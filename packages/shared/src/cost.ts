/**
 * The "real monthly cost" shown on cards, the detail page and the wizard preview.
 * The API's search pipeline computes the same formula in MongoDB ($addFields); a test keeps
 * the two in sync.
 */
export const METERED_UNITS_PER_MONTH = 60;

export interface CostInput {
  occupancy?: { sharing: number; rent: number }[] | null;
  food?: { type?: string | null; chargeMonthly?: number | null } | null;
  utilities?: {
    electricity?: string | null;
    ratePerUnit?: number | null;
    inverterBackup?: boolean | null;
    inverterCharge?: number | null;
    wifi?: boolean | null;
    wifiCharge?: number | null;
  } | null;
  maintenanceMonthly?: number | null;
}

export interface CostBreakdown {
  sharing: number | null;
  rent: number;
  food: number;
  electricity: number;
  inverter: number;
  wifi: number;
  maintenance: number;
  total: number;
}

/** Cost for one sharing type, or for the cheapest option when `sharing` is omitted. */
export function costBreakdown(p: CostInput, sharing?: number): CostBreakdown {
  const options = p.occupancy ?? [];
  const chosen =
    (sharing !== undefined ? options.find((o) => o.sharing === sharing) : undefined) ??
    options.reduce<{ sharing: number; rent: number } | undefined>(
      (min, o) => (!min || o.rent < min.rent ? o : min),
      undefined,
    );
  const u = p.utilities ?? {};
  const rent = chosen?.rent ?? 0;
  const food = p.food && p.food.type && p.food.type !== 'none' ? (p.food.chargeMonthly ?? 0) : 0;
  const electricity =
    u.electricity === 'metered' ? Math.round(METERED_UNITS_PER_MONTH * (u.ratePerUnit ?? 0)) : 0;
  const inverter = u.inverterBackup ? (u.inverterCharge ?? 0) : 0;
  const wifi = u.wifi ? (u.wifiCharge ?? 0) : 0;
  const maintenance = p.maintenanceMonthly ?? 0;
  return {
    sharing: chosen?.sharing ?? null,
    rent,
    food,
    electricity,
    inverter,
    wifi,
    maintenance,
    total: rent + food + electricity + inverter + wifi + maintenance,
  };
}

export const estimateMonthlyCost = (p: CostInput, sharing?: number) =>
  costBreakdown(p, sharing).total;
