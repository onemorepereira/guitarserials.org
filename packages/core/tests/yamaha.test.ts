import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

const opts = { todayYear: 2026 };
const decode = (s: string, listingYear?: number) =>
  matchSerial(s, 'yamaha', listingYear === undefined ? opts : { ...opts, listingYear });

describe('Yamaha serials (2001+)', () => {
  it('AC5: IML134213 → Indonesia, 13 May 2026 (as the scraper fixture records)', () => {
    const r = decode('IML134213');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('yamaha_indonesia');
    expect(r!.decodedYear).toBe(2026);
    expect(r!.decodedMonth).toBe(5);
    expect(r!.decodedDay).toBe(13);
    expect(r!.confidenceTier).toBe('high');
    expect(r!.serial).toBe('IML134213');
  });

  it('brand id is case-insensitive', () => {
    expect(matchSerial('IML134213', 'Yamaha', opts)!.decodedYear).toBe(2026);
  });

  it('Japan: LLL + 3-digit unit + factory letter', () => {
    const r = decode('IKZ401E');
    expect(r!.brandFormat).toBe('yamaha_japan');
    expect(r!.decodedYear).toBe(2024);
    expect(r!.decodedMonth).toBe(12);
    expect(r!.decodedDay).toBeNull();
  });

  it('year letters Q=0 … P=9', () => {
    expect(decode('QIM180013')!.decodedYear).toBe(2002);
    expect(decode('HPN153090')!.decodedYear).toBe(2019);
    expect(decode('IHY203223')!.decodedYear).toBe(2021);
    expect(decode('IQH103133')!.decodedYear).toBe(2020);
  });

  it('month letters H–P = Jan–Sep, X/Y/Z = Oct–Dec', () => {
    expect(decode('IIH253505')!.decodedMonth).toBe(1);
    expect(decode('ILP103133')!.decodedMonth).toBe(9);
    expect(decode('ILX313254')!.decodedMonth).toBe(10);
    expect(decode('ILY043213')!.decodedMonth).toBe(11);
    expect(decode('IJZ133617')!.decodedMonth).toBe(12);
  });

  it('day boundaries: 01 and 31 accepted, 00 and 32 rejected', () => {
    expect(decode('ILH014003')!.decodedDay).toBe(1);
    expect(decode('ILX313254')!.decodedDay).toBe(31);
    expect(decode('ILP003133')).toBeNull();
    expect(decode('ILP323133')).toBeNull();
  });

  it('year boundaries: QH (2001) is the first year, QQ (2000) is rejected', () => {
    expect(decode('QHH014003')!.decodedYear).toBe(2001);
    expect(decode('QQP103133')).toBeNull();
    expect(decode('IQH103133')!.decodedYear).toBe(2020);
  });

  describe('I/O restore (typed or OCR 1/0 for I/O)', () => {
    it('ILO124003 → August 2025 (O is a month letter)', () => {
      const r = decode('ILO124003');
      expect(r!.decodedYear).toBe(2025);
      expect(r!.decodedMonth).toBe(8);
      expect(r!.decodedDay).toBe(12);
    });

    it('IL0124003: 0 in the month position reads as O', () => {
      const r = decode('IL0124003');
      expect(r!.serial).toBe('ILO124003');
      expect(r!.decodedMonth).toBe(8);
    });

    it('1LJ274228: leading 1 reads as I → March 2025', () => {
      const r = decode('1LJ274228');
      expect(r!.serial).toBe('ILJ274228');
      expect(r!.decodedYear).toBe(2025);
      expect(r!.decodedMonth).toBe(3);
      expect(r!.decodedDay).toBe(27);
    });

    it('IJI273448 and IJ1273448 both → February 2023', () => {
      for (const s of ['IJI273448', 'IJ1273448']) {
        const r = decode(s);
        expect(r!.serial).toBe('IJI273448');
        expect(r!.decodedYear).toBe(2023);
        expect(r!.decodedMonth).toBe(2);
      }
    });

    it('I1X043464: 1 in the second year position reads as I → 2022', () => {
      expect(decode('I1X043464')!.decodedYear).toBe(2022);
    });

    it('an all-digit start is a plain number, not a Yamaha serial', () => {
      expect(decode('110124003')).toBeNull();
    });
  });

  it('year mismatch with the listing lowers the tier', () => {
    expect(decode('ILP103133', 2025)!.confidenceTier).toBe('high');
    expect(decode('ILP103133', 2022)!.confidenceTier).toBe('review');
    expect(decode('HPN153090', 2026)!.confidenceTier).toBe('rejected');
  });

  describe('impossible dates are rejected', () => {
    it('a year after todayYear: IPX021B (2029), IOH010001 (2028), INH154003 (2027)', () => {
      expect(decode('IPX021B')).toBeNull();
      expect(decode('IOH010001')).toBeNull();
      expect(decode('INH154003')).toBeNull();
    });

    it('the todayYear itself decodes, and a later todayYear lets a later year through', () => {
      expect(decode('IMH154003')!.decodedYear).toBe(2026);
      const r = matchSerial('INH154003', 'yamaha', { todayYear: 2027 });
      expect(r!.decodedYear).toBe(2027);
      expect(r!.decodedMonth).toBe(1);
      expect(r!.decodedDay).toBe(15);
    });

    it('a day past the end of its month: HPI310112 (31 February), ILK314003 (31 April)', () => {
      expect(decode('HPI310112')).toBeNull();
      expect(decode('ILK314003')).toBeNull();
      expect(decode('ILJ314003')!.decodedDay).toBe(31); // 31 March exists
      expect(decode('ILK304003')!.decodedDay).toBe(30); // 30 April exists
    });

    it('29 February only in a leap year', () => {
      const leap = decode('IKI294003'); // 2024
      expect(leap!.decodedYear).toBe(2024);
      expect(leap!.decodedMonth).toBe(2);
      expect(leap!.decodedDay).toBe(29);
      expect(decode('ILI294003')).toBeNull(); // 2025
      expect(decode('ILI284003')!.decodedDay).toBe(28);
      expect(decode('IKI304003')).toBeNull(); // 30 February, even in a leap year
    });
  });

  it.each([
    'GLP103133', // G is not a year letter
    'JLP103133', // J is not a decade letter
    'ILQ103133', // Q is not a month letter
    'ILR103133', // R is not a month letter
    'ILP10313', // too short
    'ILP1031333', // too long
    'IKZ401', // Japan without factory letter
    'IKZ4011E', // Japan with 4-digit unit
    'RSP20',
    'YAMAHA',
    'MADEININDONESIA',
  ])('rejects %s', (s) => {
    expect(decode(s)).toBeNull();
  });
});
