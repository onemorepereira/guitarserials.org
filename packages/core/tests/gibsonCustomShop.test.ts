import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

describe('Gibson Custom Shop serials', () => {
  it('CS prefix', () => {
    // 2026-05-01: matchSerial defaults todayYear to current year, so
    // CS-prefix with no listing year now decodes to most-recent valid
    // year (was null before). Pure-format assertions are the stable bits.
    const r = matchSerial('CS12345', 'Gibson Custom Shop');
    expect(r).not.toBeNull();
    expect(r!.serial).toBe('CS12345');
    expect(r!.brandFormat).toBe('gibson_cs');
  });

  it('CS prefix 3 digits', () => {
    const r = matchSerial('CS943', 'Gibson Custom Shop');
    expect(r).not.toBeNull();
    expect(r!.serial).toBe('CS943');
    expect(r!.brandFormat).toBe('gibson_cs');
  });

  it('CS prefix lowercase input', () => {
    const r = matchSerial('cs12345', 'Gibson Custom Shop');
    expect(r).not.toBeNull();
    expect(r!.serial).toBe('CS12345');
  });

  const artistCases: Array<[string, string]> = [
    ['JP1234', 'jp'],
    ['JPP123', 'jpp'],
    ['AFD1234', 'afd'],
    ['PETE123', 'pete'],
    ['ACE138', 'ace'],
    ['ANACONDA025', 'anaconda'],
    ['JOEB030', 'joeb'],
    ['JCW053', 'jcw'],
    ['SL330', 'sl'],
    ['SLASH58V060', 'slash58v'],
    ['PT041', 'pt (pete townshend)'],
    ['RG1333', 'rg (robot guitar)'],
  ];
  for (const [serial, label] of artistCases) {
    it(`artist prefix ${label} (${serial})`, () => {
      const r = matchSerial(serial, 'Gibson Custom Shop');
      expect(r).not.toBeNull();
      expect(r!.brandFormat).toBe('gibson_cs_artist');
    });
  }

  it('artist prefix ace has high tier', () => {
    const r = matchSerial('ACE138', 'Gibson Custom Shop');
    expect(r!.confidenceTier).toBe('high');
  });

  it("collector's Choice prefix", () => {
    const r = matchSerial('CC34A103', 'Gibson Custom Shop');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_cs_collectors_choice');
    expect(r!.decodedYear).toBeNull();
  });

  it('historic reissue 5-digit with year', () => {
    const r = matchSerial('12345', 'Gibson Custom Shop', { listingYear: 2020 });
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_cs_historic');
  });

  it('historic reissue 6-digit with year', () => {
    const r = matchSerial('123456', 'Gibson Custom Shop', { listingYear: 2020 });
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_cs_historic');
  });

  it('historic R9 reissue 991234 = 1959 reissue built in 1999', () => {
    const r = matchSerial('991234', 'Gibson Custom Shop', { listingYear: 1999 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBe(1999);
  });

  it('historic R8 reissue 881234 = 1958 reissue built in 2008 (listing year context)', () => {
    const r = matchSerial('881234', 'Gibson Custom Shop', { listingYear: 2008 });
    expect(r!.decodedYear).toBe(2008);
  });

  it('historic R4 reissue 441234 = 1954 reissue built in 2004', () => {
    const r = matchSerial('441234', 'Gibson Custom Shop', { listingYear: 2004 });
    expect(r!.decodedYear).toBe(2004);
  });

  it('historic R0 reissue 001234 = 1960 reissue built in 2010', () => {
    const r = matchSerial('001234', 'Gibson Custom Shop', { listingYear: 2010 });
    expect(r!.decodedYear).toBe(2010);
  });

  it('non-R-series 5-digit historic leaves year null', () => {
    // First digit 1 is not a valid R-series model digit.
    const r = matchSerial('12345', 'Gibson Custom Shop', { listingYear: 2020 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBeNull();
  });

  it('historic reissue matches format without listing year, year null', () => {
    // Without a listing year we can't pin the build year, but the format is
    // still a Custom Shop historic reissue — claim it with year null so the
    // user gets a format identification. First digit 1 is not R-series so
    // year would be null regardless.
    const r = matchSerial('12345', 'Gibson Custom Shop');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBeNull();
  });

  it('historic R9 reissue 92414 without listing year matches format, year null', () => {
    // First digit 9 = R9/1959 reissue, second digit 2 = build-year digit
    // (2002, 2012, 2022). Without a listing year we can't pick among the
    // decades — format matches, year left null.
    const r = matchSerial('92414', 'Gibson Custom Shop');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBeNull();
  });

  it('historic R9 reissue 92414 with listing year snaps to decade', () => {
    const r = matchSerial('92414', 'Gibson Custom Shop', { listingYear: 2014 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBe(2012);
  });

  it('short numeric matches as pre-1977 for Gibson (not CS historic)', () => {
    const r = matchSerial('12345', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_pre1977');
  });
});

describe('Gibson CS historic gating', () => {
  it('plain Gibson 5-digit with no hint not claimed', () => {
    const m = matchSerial('12345', 'Gibson', { listingYear: 1995 });
    if (m !== null) {
      expect(m.brandFormat).not.toBe('gibson_cs_historic');
    }
  });

  it('plain Gibson with reissue hint is claimed', () => {
    const m = matchSerial('12345', 'Gibson', {
      listingYear: 1995,
      modelHint: 'Les Paul Reissue R9',
    });
    expect(m).not.toBeNull();
    expect(m!.brandFormat).toBe('gibson_cs_historic');
  });

  it('Gibson Custom Shop brand claims without hint', () => {
    const m = matchSerial('12345', 'Gibson Custom Shop', { listingYear: 1995 });
    expect(m).not.toBeNull();
    expect(m!.brandFormat).toBe('gibson_cs_historic');
  });

  it('plain Gibson historic keyword is claimed', () => {
    const m = matchSerial('12345', 'Gibson', {
      listingYear: 1995,
      modelHint: 'Les Paul Standard Historic',
    });
    expect(m).not.toBeNull();
    expect(m!.brandFormat).toBe('gibson_cs_historic');
  });

  it('plain Gibson Murphy Lab is claimed', () => {
    const m = matchSerial('12345', 'Gibson', {
      listingYear: 2020,
      modelHint: 'Les Paul Murphy Lab',
    });
    expect(m).not.toBeNull();
    expect(m!.brandFormat).toBe('gibson_cs_historic');
  });
});

describe('Gibson CS year decode', () => {
  it('CS5 snap to closest decade via listing year', () => {
    const m = matchSerial('CS10845', 'Gibson Custom Shop', { listingYear: 2001 });
    expect(m).not.toBeNull();
    expect(m!.decodedYear).toBe(2001);
    expect(m!.brandFormat).toBe('gibson_cs');
    expect(m!.confidenceTier).toBe('high');
  });

  it('CS5 same Y different decade via listing year', () => {
    const m = matchSerial('CS10845', 'Gibson Custom Shop', { listingYear: 2021 });
    expect(m).not.toBeNull();
    expect(m!.decodedYear).toBe(2021);
    expect(m!.brandFormat).toBe('gibson_cs');
  });

  it('CS no listing year still decodes via todayYear default', () => {
    // 2026-05-01: behaviour change. matchSerial now defaults todayYear
    // to current year, so even without a listingYear we get a year.
    // Y=1 → year ends in 1 (could be 1991/2001/2011/2021/2031...).
    const m = matchSerial('CS10845', 'Gibson Custom Shop');
    expect(m).not.toBeNull();
    expect(m!.brandFormat).toBe('gibson_cs');
    expect(m!.decodedYear).not.toBeNull();
    expect(m!.decodedYear! % 10).toBe(1);
  });

  it('CS pre-1993 listing snaps up to 1995', () => {
    const m = matchSerial('CS51234', 'Gibson Custom Shop', { listingYear: 1990 });
    expect(m).not.toBeNull();
    expect(m!.decodedYear).toBe(1995);
  });

  it('CS6 dual decode double-Y preferred when matches', () => {
    const m = matchSerial('CS202150', 'Gibson Custom Shop', { listingYear: 2020 });
    expect(m).not.toBeNull();
    expect(m!.decodedYear).toBe(2020);
    expect(m!.brandFormat).toBe('gibson_cs_yyrrrr');
    expect(m!.candidates.length).toBe(2);
  });

  it('CS6 single-Y chosen when double-YY invalid', () => {
    const m = matchSerial('CS500544', 'Gibson Custom Shop', { listingYear: 2025 });
    expect(m).not.toBeNull();
    expect(m!.decodedYear).toBe(2025);
    expect(m!.brandFormat).toBe('gibson_cs');
    expect(m!.candidates.length).toBe(1);
  });

  it('CS year mismatch large gap snap', () => {
    const m2 = matchSerial('CS92345', 'Gibson Custom Shop', { listingYear: 1998 });
    expect(m2).not.toBeNull();
    expect(m2!.decodedYear).toBe(1999);
    expect(m2!.confidenceTier).toBe('high');
  });

  it('CS double-YY 90s range', () => {
    const m = matchSerial('CS942150', 'Gibson Custom Shop', { listingYear: 1994 });
    expect(m).not.toBeNull();
    expect(m!.decodedYear).toBe(1994);
    expect(m!.brandFormat).toBe('gibson_cs_yyrrrr');
  });
});

describe('Gibson CS — todayYear fallback when no listing year', () => {
  // Mirrored from reverb-scrapper sibling project (commit 323b0b9).
  // Single-digit Y in CSYRRRR collides every 10 years across
  // 1990s/2000s/2010s/2020s. With no listing year, bias to the most-
  // recent valid year ≤ todayYear. Right ~70%+ of the time given
  // current production volume.

  it('biases to most-recent valid year ≤ todayYear when no listing year', () => {
    // CS500091 — Y=5 → options [1995, 2005, 2015, 2025] → cap at 2026 → 2025.
    const r = matchSerial('CS500091', 'Gibson Custom Shop', { todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs');
    expect(r!.decodedYear).toBe(2025);
  });

  it('listing year still wins over todayYear when both supplied', () => {
    const r = matchSerial('CS500091', 'Gibson Custom Shop', {
      listingYear: 2005,
      todayYear: 2026,
    });
    expect(r!.decodedYear).toBe(2005);
  });

  it('todayYear too old for any valid decade returns null year', () => {
    // CS launched 1993; todayYear=1991 means even Y=4 → 1994 is in the future.
    const r = matchSerial('CS50001', 'Gibson Custom Shop', { todayYear: 1991 });
    expect(r!.decodedYear).toBeNull();
  });

  it('plain Gibson brand also benefits (sellers often mis-tag)', () => {
    // Mirror of reverb-side test_cs_via_plain_gibson_brand_propagates_today_year.
    const r = matchSerial('CS600945', 'Gibson', {
      modelHint: 'Les Paul Custom',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs');
    expect(r!.decodedYear).toBe(2026);
  });

  it('matchSerial defaults todayYear to current calendar year', () => {
    // Without explicit todayYear, the dispatcher still applies the
    // bias-to-recent fallback. Y=1 → year ends in 1.
    const r = matchSerial('CS10845', 'Gibson Custom Shop');
    expect(r!.decodedYear).not.toBeNull();
    expect(r!.decodedYear! % 10).toBe(1);
  });
});

describe('Gibson CS — Murphy Lab letter-suffix', () => {
  // Mirrored from reverb-scrapper sibling project (commit 323b0b9).
  // Tom Murphy's hand-aged Custom Shop instruments use letters in the
  // body (CSLB<run-letter>[<seq>]). Year is not encoded in the serial.

  it('CSLBH recognized as Murphy Lab format', () => {
    const r = matchSerial('CSLBH', 'Gibson Custom Shop');
    expect(r!.brandFormat).toBe('gibson_cs_murphy_lab');
    expect(r!.decodedYear).toBeNull();
  });

  it('CSLBA1234 (letter + sequential) recognized as Murphy Lab format', () => {
    const r = matchSerial('CSLBA1234', 'Gibson Custom Shop');
    expect(r!.brandFormat).toBe('gibson_cs_murphy_lab');
  });

  it('Murphy Lab also resolves under plain Gibson brand', () => {
    const r = matchSerial('CSLBH', 'Gibson');
    expect(r!.brandFormat).toBe('gibson_cs_murphy_lab');
  });
});

describe('Gibson CS decade snap is capped at todayYear (not 2030)', () => {
  it('97170 on a 2026 listing snaps to 2017, never 2027', () => {
    const r = matchSerial('97170', 'Gibson Custom Shop', { listingYear: 2026, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBe(2017);
    expect(r!.confidenceTier).toBe('rejected');
  });

  it('CS702511 on a 2026 listing snaps to 2017', () => {
    const r = matchSerial('CS702511', 'Gibson Custom Shop', { listingYear: 2026, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs');
    expect(r!.decodedYear).toBe(2017);
  });

  it('the same serial reaches 2027 once today does', () => {
    const r = matchSerial('97170', 'Gibson Custom Shop', { listingYear: 2026, todayYear: 2027 });
    expect(r!.decodedYear).toBe(2027);
  });
});

describe('Gibson CS year-first (Y0NNNN on SG / Firebird / Les Paul Custom), field evidence', () => {
  it('401115 on a 2024 Firebird listing is a 2024 build, not a 2020 R4', () => {
    const r = matchSerial('401115', 'Gibson Custom Shop', {
      listingYear: 2024,
      modelHint: 'Firebird',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_year_first');
    expect(r!.decodedYear).toBe(2024);
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('a build before the listing year counts double (listing stores a range start)', () => {
    const r = matchSerial('401115', 'Gibson Custom Shop', {
      listingYear: 2020,
      modelHint: 'Firebird',
      todayYear: 2026,
    });
    expect(r!.decodedYear).toBe(2024);
    expect(r!.confidenceTier).toBe('review');
  });

  it('a wide gap asks for review instead of rejecting', () => {
    const r = matchSerial('600480', 'Gibson Custom Shop', {
      listingYear: 2025,
      modelHint: 'Les Paul Custom',
      todayYear: 2025,
    });
    expect(r!.brandFormat).toBe('gibson_cs_year_first');
    expect(r!.decodedYear).toBe(2016);
    expect(r!.confidenceTier).toBe('review');
  });

  it('no listing year: the format, no year, medium', () => {
    const r = matchSerial('401115', 'Gibson Custom Shop', {
      modelHint: 'Firebird',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_year_first');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it("'54/'57 Les Paul Customs and ES models keep the reissue reading", () => {
    for (const hint of [
      "'57 Les Paul Custom",
      '1954 Les Paul Custom',
      'Les Paul Custom R7',
      'ES-Les Paul Custom',
    ]) {
      const r = matchSerial('401115', 'Gibson Custom Shop', {
        listingYear: 2024,
        modelHint: hint,
        todayYear: 2026,
      });
      expect(r!.brandFormat, hint).toBe('gibson_cs_historic');
    }
  });

  it('SG wins even with a 57 in the hint; plain Gibson route with a reissue hint', () => {
    const r = matchSerial('404321', 'Gibson', {
      listingYear: 2024,
      modelHint: 'SG Standard Reissue',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_year_first');
    expect(r!.decodedYear).toBe(2024);
  });
});

describe('Gibson CS Y9 (early Custom Shop Y9NNN(N), 1995-1998), field evidence', () => {
  it('59410 on a 1995 Les Paul Classic', () => {
    const r = matchSerial('59410', 'Gibson Custom Shop', {
      listingYear: 1995,
      modelHint: 'Les Paul Classic',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_y9');
    expect(r!.decodedYear).toBe(1995);
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('791550 on a 1997 ES-336', () => {
    const r = matchSerial('791550', 'Gibson Custom Shop', {
      listingYear: 1997,
      modelHint: 'ES-336',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_y9');
    expect(r!.decodedYear).toBe(1997);
  });

  it('a Les Paul Classic needs no listing year (or one no later than 2000)', () => {
    expect(
      matchSerial('59239', 'Gibson Custom Shop', {
        modelHint: 'Les Paul Classic',
        todayYear: 2026,
      })!.decodedYear,
    ).toBe(1995);
    expect(
      matchSerial('59239', 'Gibson Custom Shop', {
        listingYear: 2001,
        modelHint: 'Les Paul Classic',
        todayYear: 2026,
      })!.brandFormat,
    ).toBe('gibson_cs_historic');
  });

  it('an R-number or reissue wording rules it out', () => {
    const r = matchSerial('59410', 'Gibson Custom Shop', {
      listingYear: 1995,
      modelHint: 'Les Paul R9',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
  });

  it('R7/R8: a listing closer to the reissue reading keeps historic', () => {
    // 791306 on 1999: Y9 reading 1997 (gap 2 > 1) → not Y9.
    const r = matchSerial('791306', 'Gibson Custom Shop', { listingYear: 1999, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBe(1999);
  });

  it('without a listing year (and not a Les Paul Classic) it is not Y9', () => {
    const r = matchSerial('69345', 'Gibson Custom Shop', {
      modelHint: 'Les Paul Florentine',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
  });
});

describe('Gibson CS R-prefix historic (R + M + Y + 4-5 digits), field evidence', () => {
  it('R860062 on a 2016 CS listing → 2016, capped at medium', () => {
    const r = matchSerial('R860062', 'Gibson Custom Shop', { listingYear: 2016, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBe(2016);
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('R8950151 (5-digit rank) on 2019 → 2019', () => {
    expect(
      matchSerial('R8950151', 'Gibson Custom Shop', { listingYear: 2019, todayYear: 2026 })!
        .decodedYear,
    ).toBe(2019);
  });

  it('a non-R-series model digit claims the format with no year', () => {
    const r = matchSerial('R560062', 'Gibson Custom Shop', { listingYear: 2016, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs_historic');
    expect(r!.decodedYear).toBeNull();
  });

  it('plain Gibson needs a reissue hint; without one R + 6 is a 1960 FON', () => {
    const cs = matchSerial('R860062', 'Gibson', {
      listingYear: 2016,
      modelHint: 'Les Paul Standard R9 Historic',
      todayYear: 2026,
    });
    expect(cs!.brandFormat).toBe('gibson_cs_historic');
    expect(cs!.decodedYear).toBe(2016);
    expect(matchSerial('R678515', 'Gibson')!.brandFormat).toBe('gibson_fon_letter');
  });
});

describe('Gibson CS G0 (G0 + Y + 3-4 digits), field evidence', () => {
  it('G06293 on a 2006 listing → 2006, capped at medium', () => {
    const r = matchSerial('G06293', 'Gibson Custom Shop', {
      listingYear: 2006,
      modelHint: '1960 Les Paul Standard Reissue',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_g0');
    expect(r!.decodedYear).toBe(2006);
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('never before 2002: a 1996 listing still reads 2006 (and is rejected)', () => {
    const r = matchSerial('G06293', 'Gibson Custom Shop', { listingYear: 1996, todayYear: 2026 });
    expect(r!.decodedYear).toBe(2006);
    expect(r!.confidenceTier).toBe('rejected');
  });

  it('no listing year: format only', () => {
    const r = matchSerial('G08353', 'Gibson', {
      modelHint: '1960 Les Paul Standard Reissue',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_g0');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it('plain Gibson without a reissue hint does not claim G0', () => {
    expect(matchSerial('G06293', 'Gibson', { listingYear: 2006, todayYear: 2026 })).toBeNull();
  });
});

describe('Gibson CS artist sigils: new sigils are field evidence (no high override)', () => {
  const newSigils = [
    'ZW147500',
    'ZW909',
    'PROTO123',
    'GCJR1300',
    'GLJR0900',
    'ACEFRE0001',
    'JOEBON12',
    'CME01762',
    'KH058',
    'EC127',
    'JWFB028',
    'LENNON197',
    'SLASH50',
    'SLASH33515',
  ];
  for (const s of newSigils) {
    it(`${s} → gibson_cs_artist, medium`, () => {
      const r = matchSerial(s, 'Gibson Custom Shop', { todayYear: 2026 });
      expect(r!.brandFormat).toBe('gibson_cs_artist');
      expect(r!.best.confidenceCap).toBe('medium');
      expect(r!.best.confidenceOverride ?? null).toBeNull();
      expect(r!.confidenceTier).toBe('medium');
    });
  }

  it('old sigils with a 6-digit body go to the capped branch', () => {
    for (const s of ['ACE123456', 'JOEB123456']) {
      const r = matchSerial(s, 'Gibson Custom Shop', { todayYear: 2026 });
      expect(r!.brandFormat, s).toBe('gibson_cs_artist');
      expect(r!.confidenceTier, s).toBe('medium');
    }
  });

  it('old sigils with their original 2-5 digit body keep high', () => {
    for (const s of ['ACE138', 'JOEB030', 'SLASH58V060', 'JP12345']) {
      const r = matchSerial(s, 'Gibson Custom Shop', { listingYear: 1990, todayYear: 2026 });
      expect(r!.confidenceTier, s).toBe('high');
    }
  });

  it('7-digit bodies stay unmatched', () => {
    expect(matchSerial('ZW1234567', 'Gibson Custom Shop', { todayYear: 2026 })).toBeNull();
  });
});

describe('Gibson short CS (CS + 3-4 digits after 2001 or undated) → review', () => {
  it('CS943 with no listing year → 2019 at review (Custom Shop route)', () => {
    const r = matchSerial('CS943', 'Gibson Custom Shop', { todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs');
    expect(r!.decodedYear).toBe(2019);
    expect(r!.confidenceTier).toBe('review');
  });

  it('the plain Gibson route applies the same rule', () => {
    const a = matchSerial('CS943', 'Gibson', { todayYear: 2026 });
    expect(a!.decodedYear).toBe(2019);
    expect(a!.confidenceTier).toBe('review');
    const b = matchSerial('CS2024', 'Gibson', { todayYear: 2026 });
    expect(b!.brandFormat).toBe('gibson_cs');
    expect(b!.confidenceTier).toBe('review');
  });

  it('a listing after 2001 → review even when the year agrees', () => {
    const r = matchSerial('CS2024', 'Gibson Custom Shop', { listingYear: 2002, todayYear: 2026 });
    expect(r!.decodedYear).toBe(2002);
    expect(r!.confidenceTier).toBe('review');
  });

  it('a listing in 2001 or earlier keeps high', () => {
    const r = matchSerial('CS2024', 'Gibson Custom Shop', { listingYear: 2001, todayYear: 2026 });
    expect(r!.decodedYear).toBe(2002);
    expect(r!.confidenceTier).toBe('high');
  });

  it('a far listing year still rejects', () => {
    const r = matchSerial('CS702', 'Gibson Custom Shop', { listingYear: 2026, todayYear: 2026 });
    expect(r!.decodedYear).toBe(2017);
    expect(r!.confidenceTier).toBe('rejected');
  });

  it('CS + 5 digits is not short', () => {
    const r = matchSerial('CS10845', 'Gibson Custom Shop', { listingYear: 2021, todayYear: 2026 });
    expect(r!.confidenceTier).toBe('high');
  });
});

describe('Gibson CS brand: 8-9 digit numerics fall through to Gibson USA (matchSerial routing)', () => {
  it('82765501 → 1985 gibson_yddd_yrrr', () => {
    const r = matchSerial('82765501', 'Gibson Custom Shop', { todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_yddd_yrrr');
    expect(r!.decodedYear).toBe(1985);
    expect(r!.confidenceTier).toBe('high');
  });

  it('121450123 → 2015 gibson_yddd_ybrrr', () => {
    const r = matchSerial('121450123', 'Gibson Custom Shop', { todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_yddd_ybrrr');
    expect(r!.decodedYear).toBe(2015);
  });

  it('92250401 on a 1990 listing → 1990-08-13', () => {
    const r = matchSerial('92250401', 'Gibson Custom Shop', { listingYear: 1990, todayYear: 2026 });
    expect(r!.decodedYear).toBe(1990);
    expect(r!.decodedMonth).toBe(8);
    expect(r!.decodedDay).toBe(13);
  });

  it('carved tops and the year-mismatch rule apply on the CS route too', () => {
    const c = matchSerial('23019002', 'Gibson Custom Shop', {
      listingYear: 2009,
      modelHint: 'LeGrande',
      todayYear: 2026,
    });
    expect(c!.brandFormat).toBe('gibson_carved_top');
    expect(c!.decodedYear).toBe(2009);
    const far = matchSerial('73529531', 'Gibson Custom Shop', {
      listingYear: 2020,
      modelHint: 'Les Paul Custom',
      todayYear: 2026,
    });
    expect(far!.decodedYear).toBe(1979);
    expect(far!.confidenceTier).toBe('rejected');
  });

  it('the 8-digit factory and 9-digit gates still refuse', () => {
    expect(matchSerial('20123456', 'Gibson Custom Shop', { todayYear: 2026 })).toBeNull();
    expect(matchSerial('521770239', 'Gibson Custom Shop', { todayYear: 2026 })).toBeNull();
  });

  it('7- and 10-digit numerics do not fall through', () => {
    expect(matchSerial('1234567890', 'Gibson Custom Shop', { todayYear: 2026 })).toBeNull();
    expect(matchSerial('12345678', 'Gibson Custom Shop', { todayYear: 2026 })).toBeNull(); // day 234 in 2015: not Memphis/carved/Bozeman
  });
});

describe('Gibson CS brand: Memphis ES and Heritage series (matchSerial routing)', () => {
  it('A09952 on a 2019 CS listing → Memphis ES, medium', () => {
    const r = matchSerial('A09952', 'Gibson Custom Shop', {
      listingYear: 2019,
      modelHint: 'ES-335',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_memphis_es');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it('A07179 on a CS listing dated 1951 keeps the A-series decode', () => {
    const r = matchSerial('A07179', 'Gibson Custom Shop', { listingYear: 1951, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_a_series');
    expect(r!.decodedYear).toBe(1951);
  });

  it('E173 on a 1983 Flying V → Heritage series, medium', () => {
    const r = matchSerial('E173', 'Gibson Custom Shop', {
      listingYear: 1983,
      modelHint: 'Flying V',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_heritage');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('K012 on a 1982 Explorer CS listing → Heritage series (A-K)', () => {
    const r = matchSerial('K012', 'Gibson Custom Shop', {
      listingYear: 1982,
      modelHint: 'Explorer',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_heritage');
  });
});
