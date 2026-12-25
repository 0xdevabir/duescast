/** Formats integer cents and basis points with whole-number arithmetic only. */
const group = (n: number) => n.toString().replace(/\B(?=(\d{3})+$)/g, ",");

/** $1,234.50, with a minus sign for negative amounts. */
export function money(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100);
  return `${cents < 0 ? "-" : ""}$${group(whole)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Whole dollars, always rounded down, so a balance never looks better than it is. Use dollarsUp for an amount someone must find. */
export function dollars(cents: number): string {
  const whole = Math.floor(cents / 100);
  return `${whole < 0 ? "-" : ""}$${group(Math.abs(whole))}`;
}

export const dollarsUp = (cents: number) => `$${group(Math.ceil(Math.abs(cents) / 100))}`;

/** Drops ".00" when an amount is whole dollars. */
export const moneyShort = (cents: number) => (cents % 100 === 0 ? dollars(cents) : money(cents));

/** 869 -> "8.69%", 2000 -> "20%". Basis points are already rounded down. */
export function percent(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const rest = bps % 100;
  return `${group(whole)}${rest ? `.${String(rest).padStart(2, "0").replace(/0$/, "")}` : ""}%`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${group(n)} ${n === 1 ? one : many}`;

/** Text for an input that holds money. */
export const moneyInput = (cents: number) => moneyShort(cents).slice(1);
/** Text for an input that holds a percentage. */
export const percentInput = (bps: number) => percent(bps).slice(0, -1).replace(/,/g, "");
/** Text for an input that holds a quantity in thousandths. */
export function quantity(milli: number): string {
  const rest = milli % 1000;
  return `${group(Math.trunc(milli / 1000))}${rest ? `.${String(rest).padStart(3, "0").replace(/0+$/, "")}` : ""}`;
}
