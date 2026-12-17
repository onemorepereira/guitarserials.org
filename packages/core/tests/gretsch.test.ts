import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

describe('Gretsch modern (2003+)', () => {
  it('does not read a 3–5 digit serial as pre-1966 on a later listing', () => {
    expect(
      matchSerial('12345', 'gretsch', { listingYear: 1975, todayYear: 2026 })?.brandFormat,
    ).toBe('gretsch_pre1981');
    expect(matchSerial('12345', 'gretsch', { listingYear: 2024, todayYear: 2026 })).toBeNull();
    expect(
      matchSerial('12345', 'gretsch', { listingYear: 1962, todayYear: 2026 })?.brandFormat,
    ).toBe('gretsch_pre1966_sequential');
  });

  it('JT07115922 = Japan Terada November 2007', () => {
    const r = matchSerial('JT07115922', 'Gretsch');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(2007);
    expect(r!.brandFormat).toBe('gretsch_modern');
    expect(r!.confidenceTier).toBe('high');
  });

  it('CS15030001 = USA Custom Shop March 2015', () => {
    const r = matchSerial('CS15030001', 'Gretsch');
    expect(r!.decodedYear).toBe(2015);
    expect(r!.brandFormat).toBe('gretsch_modern');
  });

  it('KS20060042 = Korea Samick June 2020', () => {
    const r = matchSerial('KS20060042', 'Gretsch');
    expect(r!.decodedYear).toBe(2020);
  });

  it('invalid factory code rejected', () => {
    expect(matchSerial('ZZ07115922', 'Gretsch')).toBeNull();
  });

  it('invalid month (13) rejected', () => {
    expect(matchSerial('JT07130001', 'Gretsch')).toBeNull();
  });
});

describe('Gretsch 1966-1972 date-coded', () => {
  it('118145 = November 1968 #145', () => {
    const r = matchSerial('118145', 'Gretsch', { listingYear: 1968 });
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(1968);
    expect(r!.brandFormat).toBe('gretsch_date_coded_1966_1972');
  });

  it('36123 = March 1966 #123 (with listing year)', () => {
    const r = matchSerial('36123', 'Gretsch', { listingYear: 1966 });
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(1966);
  });

  it('out-of-era 5-digit falls through to pre-1966 sequential (year null)', () => {
    // 35123: year-digit=5 is outside the 1966-1972 date-coded window (0-2/6-9),
    // so the date-coded rule doesn't fire. The pre-1966 sequential fallback
    // catches it as a format match with no decoded year.
    const r = matchSerial('35123', 'Gretsch');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gretsch_pre1966_sequential');
    expect(r!.decodedYear).toBeNull();
  });
});

describe('Gretsch pre-1966 sequential', () => {
  it('3-digit serial matches (handwritten 1939-1945 era)', () => {
    const r = matchSerial('342', 'Gretsch');
    expect(r!.brandFormat).toBe('gretsch_pre1966_sequential');
    expect(r!.decodedYear).toBeNull();
  });

  it('4-digit serial matches (1945-1954 era)', () => {
    const r = matchSerial('5000', 'Gretsch');
    expect(r!.brandFormat).toBe('gretsch_pre1966_sequential');
  });

  it('5-digit serial in pre-1966 era falls through when date-coded is invalid', () => {
    // 55000: M=5, Y=5 — year-digit 5 is outside the date-coded 0-2/6-9 window,
    // so date-coded rejects and pre-1966 sequential catches it.
    const r = matchSerial('55000', 'Gretsch');
    expect(r!.brandFormat).toBe('gretsch_pre1966_sequential');
  });
});

describe('Gretsch JT month 00 (field evidence)', () => {
  it('JT25000004 → 2025, no month, gretsch_modern capped at medium', () => {
    const r = matchSerial('JT25000004', 'Gretsch', { todayYear: 2026 });
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(2025);
    expect(r!.decodedMonth).toBeNull();
    expect(r!.brandFormat).toBe('gretsch_modern');
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.best.confidenceOverride).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it('JT25001712 on a 2025 listing stays medium', () => {
    const r = matchSerial('JT25001712', 'Gretsch', { listingYear: 2025, todayYear: 2026 });
    expect(r!.decodedYear).toBe(2025);
    expect(r!.confidenceTier).toBe('medium');
  });

  it('a far-off listing year is not overridden to high', () => {
    const r = matchSerial('JT25000004', 'Gretsch', { listingYear: 2010, todayYear: 2026 });
    expect(r!.decodedYear).toBe(2025);
    expect(r!.confidenceTier).toBe('rejected');
  });

  it('JT with a real month keeps its high override', () => {
    const r = matchSerial('JT25031234', 'Gretsch', { todayYear: 2026 });
    expect(r!.decodedMonth).toBe(3);
    expect(r!.best.confidenceCap).toBeNull();
    expect(r!.confidenceTier).toBe('high');
  });
});

describe('Gretsch modern factories with no year', () => {
  const noYear = [
    'CYG23010987',
    'IS21070456',
    'US20034512',
    'VS24011234',
    'KY123456',
    'CYK1234567890',
  ];
  for (const s of noYear) {
    it(`${s} → gretsch_modern, no year`, () => {
      const r = matchSerial(s, 'Gretsch', { todayYear: 2026 });
      expect(r!.brandFormat).toBe('gretsch_modern');
      expect(r!.decodedYear).toBeNull();
    });
  }

  it('out-of-range month falls back to no year (KS12345678)', () => {
    const r = matchSerial('KS12345678', 'Gretsch', { todayYear: 2026 });
    expect(r!.brandFormat).toBe('gretsch_modern');
    expect(r!.decodedYear).toBeNull();
    expect(r!.decodedMonth).toBeNull();
  });

  it('core keeps the year decode for JD/KS/CY with a valid month', () => {
    expect(matchSerial('KS19011234', 'Gretsch', { todayYear: 2026 })!.decodedYear).toBe(2019);
    expect(matchSerial('JD18034567', 'Gretsch', { todayYear: 2026 })!.decodedYear).toBe(2018);
  });

  it('5 or 11 digits after the factory code are not claimed', () => {
    expect(matchSerial('KS12345', 'Gretsch', { todayYear: 2026 })).toBeNull();
    expect(matchSerial('KS12345678901', 'Gretsch', { todayYear: 2026 })).toBeNull();
  });
});

describe('Gretsch pre-1981 numeric', () => {
  it('6-digit serial on a pre-1981 listing → gretsch_pre1981, no year', () => {
    const r = matchSerial('123456', 'Gretsch', { listingYear: 1965, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gretsch_pre1981');
    expect(r!.decodedYear).toBeNull();
  });

  it('needs a listing year before 1981', () => {
    // 553456: month 5 / year digit 5 is not a 1966-1972 date code.
    expect(
      matchSerial('553456', 'Gretsch', { listingYear: 1975, todayYear: 2026 })!.brandFormat,
    ).toBe('gretsch_pre1981');
    expect(matchSerial('553456', 'Gretsch', { todayYear: 2026 })).toBeNull();
    expect(matchSerial('553456', 'Gretsch', { listingYear: 1981, todayYear: 2026 })).toBeNull();
  });

  it('core 1966-1972 date code keeps precedence', () => {
    const r = matchSerial('118145', 'Gretsch', { listingYear: 1968, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gretsch_date_coded_1966_1972');
  });

  it('core pre-1966 sequential keeps precedence for 4-5 digits', () => {
    const r = matchSerial('12345', 'Gretsch', { listingYear: 1962, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gretsch_pre1966_sequential');
  });
});
