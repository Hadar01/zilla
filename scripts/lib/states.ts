// States and union territories as named in the SoI file (STATE_C), with display
// names, ISO 3166-2:IN codes, the short label used to disambiguate duplicate
// district names, and a broad region used to balance the daily schedule.

export type Region = 'North' | 'Central' | 'East' | 'Northeast' | 'West' | 'South';

export interface StateInfo {
  soi: string;
  name: string;
  code: string; // ISO 3166-2:IN suffix
  short: string; // label inside "Name (State)"
  region: Region;
  ut: boolean;
}

export const STATES: StateInfo[] = [
  { soi: 'ANDAMAN & NICOBAR', name: 'Andaman and Nicobar Islands', code: 'AN', short: 'A&N Islands', region: 'South', ut: true },
  { soi: 'ANDHRA PRADESH', name: 'Andhra Pradesh', code: 'AP', short: 'AP', region: 'South', ut: false },
  { soi: 'ARUNACHAL PRADESH', name: 'Arunachal Pradesh', code: 'AR', short: 'Arunachal', region: 'Northeast', ut: false },
  { soi: 'ASSAM', name: 'Assam', code: 'AS', short: 'Assam', region: 'Northeast', ut: false },
  { soi: 'BIHAR', name: 'Bihar', code: 'BR', short: 'Bihar', region: 'East', ut: false },
  { soi: 'CHANDIGARH', name: 'Chandigarh', code: 'CH', short: 'Chandigarh', region: 'North', ut: true },
  { soi: 'CHHATTISGARH', name: 'Chhattisgarh', code: 'CT', short: 'Chhattisgarh', region: 'Central', ut: false },
  { soi: 'DADRA & NAGAR HAVELI & DAMAN & DIU', name: 'Dadra and Nagar Haveli and Daman and Diu', code: 'DH', short: 'DNH&DD', region: 'West', ut: true },
  { soi: 'DELHI', name: 'Delhi', code: 'DL', short: 'Delhi', region: 'North', ut: true },
  { soi: 'GOA', name: 'Goa', code: 'GA', short: 'Goa', region: 'West', ut: false },
  { soi: 'GUJARAT', name: 'Gujarat', code: 'GJ', short: 'Gujarat', region: 'West', ut: false },
  { soi: 'HARYANA', name: 'Haryana', code: 'HR', short: 'Haryana', region: 'North', ut: false },
  { soi: 'HIMACHAL PRADESH', name: 'Himachal Pradesh', code: 'HP', short: 'HP', region: 'North', ut: false },
  { soi: 'JAMMU AND KASHMIR', name: 'Jammu and Kashmir', code: 'JK', short: 'J&K', region: 'North', ut: true },
  { soi: 'JHARKHAND', name: 'Jharkhand', code: 'JH', short: 'Jharkhand', region: 'East', ut: false },
  { soi: 'KARNATAKA', name: 'Karnataka', code: 'KA', short: 'Karnataka', region: 'South', ut: false },
  { soi: 'KERALA', name: 'Kerala', code: 'KL', short: 'Kerala', region: 'South', ut: false },
  { soi: 'LADAKH', name: 'Ladakh', code: 'LA', short: 'Ladakh', region: 'North', ut: true },
  { soi: 'LAKSHADWEEP', name: 'Lakshadweep', code: 'LD', short: 'Lakshadweep', region: 'South', ut: true },
  { soi: 'MADHYA PRADESH', name: 'Madhya Pradesh', code: 'MP', short: 'MP', region: 'Central', ut: false },
  { soi: 'MAHARASHTRA', name: 'Maharashtra', code: 'MH', short: 'Maharashtra', region: 'West', ut: false },
  { soi: 'MANIPUR', name: 'Manipur', code: 'MN', short: 'Manipur', region: 'Northeast', ut: false },
  { soi: 'MEGHALAYA', name: 'Meghalaya', code: 'ML', short: 'Meghalaya', region: 'Northeast', ut: false },
  { soi: 'MIZORAM', name: 'Mizoram', code: 'MZ', short: 'Mizoram', region: 'Northeast', ut: false },
  { soi: 'NAGALAND', name: 'Nagaland', code: 'NL', short: 'Nagaland', region: 'Northeast', ut: false },
  { soi: 'ODISHA', name: 'Odisha', code: 'OR', short: 'Odisha', region: 'East', ut: false },
  { soi: 'PUDUCHERRY', name: 'Puducherry', code: 'PY', short: 'Puducherry', region: 'South', ut: true },
  { soi: 'PUNJAB', name: 'Punjab', code: 'PB', short: 'Punjab', region: 'North', ut: false },
  { soi: 'RAJASTHAN', name: 'Rajasthan', code: 'RJ', short: 'Rajasthan', region: 'North', ut: false },
  { soi: 'SIKKIM', name: 'Sikkim', code: 'SK', short: 'Sikkim', region: 'Northeast', ut: false },
  { soi: 'TAMIL NADU', name: 'Tamil Nadu', code: 'TN', short: 'Tamil Nadu', region: 'South', ut: false },
  { soi: 'TELANGANA', name: 'Telangana', code: 'TG', short: 'Telangana', region: 'South', ut: false },
  { soi: 'TRIPURA', name: 'Tripura', code: 'TR', short: 'Tripura', region: 'Northeast', ut: false },
  { soi: 'UTTAR PRADESH', name: 'Uttar Pradesh', code: 'UP', short: 'UP', region: 'Central', ut: false },
  { soi: 'UTTARAKHAND', name: 'Uttarakhand', code: 'UK', short: 'Uttarakhand', region: 'North', ut: false },
  { soi: 'WEST BENGAL', name: 'West Bengal', code: 'WB', short: 'West Bengal', region: 'East', ut: false },
];

export const STATE_BY_SOI = new Map(STATES.map((s) => [s.soi, s]));

/** SoI polygons whose STATE_C or District_C starts with this are inter-state disputed patches, not districts. */
export const DISPUTED_PREFIX = 'DISPUTED';
