/** `GET /shipping/serviceability?pincode=`. `serviceable: null` = the check itself is unavailable. */
export type Serviceability = {
  pincode: string;
  serviceable: boolean | null;
  reason?: 'CHECK_UNAVAILABLE';
  city: string | null;
  stateCode: string | null;
  estimatedDelivery: { minDays: number; maxDays: number } | null;
  codAvailable: boolean;
};
