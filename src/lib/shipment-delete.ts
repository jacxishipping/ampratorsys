import { Prisma } from '@prisma/client';
import { recalculateUserLedgerBalances } from '@/lib/user-ledger';
import { recalculateCompanyLedgerBalances } from '@/lib/company-ledger';
import { recalculatePartnerPortalLedgerBalances } from '@/lib/partner-portal-ledger';

type DbClient = Prisma.TransactionClient;

export type ShipmentDeleteScope = {
  userIds: Set<string>;
  companyIds: Set<string>;
  partnerScopes: Map<string, { portalId: string; partnerCustomerId: string }>;
  containerIds: Set<string>;
};

export function createShipmentDeleteScope(): ShipmentDeleteScope {
  return {
    userIds: new Set<string>(),
    companyIds: new Set<string>(),
    partnerScopes: new Map<string, { portalId: string; partnerCustomerId: string }>(),
    containerIds: new Set<string>(),
  };
}

function mergeScope(target: ShipmentDeleteScope, source: ShipmentDeleteScope) {
  source.userIds.forEach((id) => target.userIds.add(id));
  source.companyIds.forEach((id) => target.companyIds.add(id));
  source.containerIds.forEach((id) => target.containerIds.add(id));
  source.partnerScopes.forEach((value, key) => target.partnerScopes.set(key, value));
}

/**
 * Removes a shipment plus every financial/operational record that was created
 * for it (ledger entries, invoices, charges, partner-portal entries) so the
 * shipment can be deleted without leaving orphaned accounting data behind.
 *
 * Runs inside the caller's transaction. Balance recalculation is intentionally
 * left to `recalculateShipmentDeleteBalances` so bulk deletes can batch it.
 */
export async function deleteShipmentRecords(
  db: DbClient,
  shipmentId: string,
): Promise<ShipmentDeleteScope | null> {
  const shipment = await db.shipment.findUnique({
    where: { id: shipmentId },
    select: { id: true, containerId: true },
  });

  if (!shipment) {
    return null;
  }

  const scope = createShipmentDeleteScope();
  if (shipment.containerId) {
    scope.containerIds.add(shipment.containerId);
  }

  const userLedgerWhere: Prisma.LedgerEntryWhereInput = {
    OR: [
      { shipmentId },
      { metadata: { path: ['shipmentId'], equals: shipmentId } },
    ],
  };

  const companyLedgerWhere: Prisma.CompanyLedgerEntryWhereInput = {
    metadata: { path: ['shipmentId'], equals: shipmentId },
  };

  const userLedgerEntries = await db.ledgerEntry.findMany({
    where: userLedgerWhere,
    select: { id: true, userId: true },
  });
  const companyLedgerEntries = await db.companyLedgerEntry.findMany({
    where: companyLedgerWhere,
    select: { id: true, companyId: true },
  });
  const partnerLedgerEntries = await db.partnerPortalLedgerEntry.findMany({
    where: { shipmentId },
    select: { id: true, portalId: true, partnerCustomerId: true },
  });
  const partnerPaymentRecords = await db.partnerPortalPaymentRecord.findMany({
    where: { shipmentId },
    select: { id: true },
  });
  const invoices = await db.userInvoice.findMany({
    where: { shipmentId },
    select: { id: true },
  });
  const charges = await db.shipmentCharge.findMany({
    where: { shipmentId },
    select: { id: true },
  });

  userLedgerEntries.forEach((entry) => scope.userIds.add(entry.userId));
  companyLedgerEntries.forEach((entry) => scope.companyIds.add(entry.companyId));
  partnerLedgerEntries.forEach((entry) =>
    scope.partnerScopes.set(`${entry.portalId}:${entry.partnerCustomerId}`, {
      portalId: entry.portalId,
      partnerCustomerId: entry.partnerCustomerId,
    }),
  );

  const invoiceIds = invoices.map((invoice) => invoice.id);
  const chargeIds = charges.map((charge) => charge.id);

  // Invoice line items can reference the shipment directly, the shipment charge,
  // or live on a per-shipment invoice. Remove all of those before the records
  // they point at are deleted.
  const lineItemFilters: Prisma.InvoiceLineItemWhereInput[] = [{ shipmentId }];
  if (chargeIds.length > 0) {
    lineItemFilters.push({ chargeId: { in: chargeIds } });
  }
  if (invoiceIds.length > 0) {
    lineItemFilters.push({ invoiceId: { in: invoiceIds } });
  }

  await db.invoiceLineItem.deleteMany({ where: { OR: lineItemFilters } });

  if (invoiceIds.length > 0) {
    await db.userInvoice.deleteMany({ where: { id: { in: invoiceIds } } });
  }

  await db.shipmentCharge.deleteMany({ where: { shipmentId } });

  if (partnerLedgerEntries.length > 0) {
    await db.partnerPortalLedgerEntry.deleteMany({
      where: { id: { in: partnerLedgerEntries.map((entry) => entry.id) } },
    });
  }

  if (partnerPaymentRecords.length > 0) {
    await db.partnerPortalPaymentRecord.deleteMany({
      where: { id: { in: partnerPaymentRecords.map((record) => record.id) } },
    });
  }

  if (userLedgerEntries.length > 0) {
    await db.ledgerEntry.deleteMany({
      where: { id: { in: userLedgerEntries.map((entry) => entry.id) } },
    });
  }

  if (companyLedgerEntries.length > 0) {
    await db.companyLedgerEntry.deleteMany({
      where: { id: { in: companyLedgerEntries.map((entry) => entry.id) } },
    });
  }

  await db.shipment.delete({ where: { id: shipmentId } });

  if (shipment.containerId) {
    await db.container.updateMany({
      where: { id: shipment.containerId, currentCount: { gt: 0 } },
      data: { currentCount: { decrement: 1 } },
    });
  }

  return scope;
}

export async function deleteShipment(
  db: DbClient,
  shipmentId: string,
): Promise<ShipmentDeleteScope | null> {
  const scope = await deleteShipmentRecords(db, shipmentId);
  if (scope) {
    await recalculateShipmentDeleteBalances(db, scope);
  }
  return scope;
}

export function mergeShipmentDeleteScopes(
  target: ShipmentDeleteScope,
  source: ShipmentDeleteScope,
) {
  mergeScope(target, source);
}

/** Recomputes running balances for every ledger touched by a shipment delete. */
export async function recalculateShipmentDeleteBalances(
  db: DbClient,
  scope: ShipmentDeleteScope,
) {
  for (const userId of scope.userIds) {
    await recalculateUserLedgerBalances(db, userId);
  }

  for (const companyId of scope.companyIds) {
    await recalculateCompanyLedgerBalances(db, companyId);
  }

  for (const { portalId, partnerCustomerId } of scope.partnerScopes.values()) {
    await recalculatePartnerPortalLedgerBalances(db, portalId, partnerCustomerId);
  }
}
