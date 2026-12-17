import { describe, expect, it } from 'vitest';
import { matchSerial } from '../src/index.js';

describe('Gibson serials', () => {
  it('8-digit valid year decode', () => {
    const r = matchSerial('82765501', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.serial).toBe('82765501');
    expect(r!.decodedYear).toBe(1985);
    expect(r!.brandFormat).toBe('gibson_yddd_yrrr');
    expect(r!.confidenceTier).toBe('high');
  });

  it('8-digit 2010s year (Memphis: sixth digit 7)', () => {
    const r = matchSerial('11523756', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(2013);
    expect(r!.brandFormat).toBe('gibson_yddd_yrrr');
  });

  it('8-digit year 2000s', () => {
    const r = matchSerial('00100789', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(2000);
  });

  it('9-digit valid', () => {
    const r = matchSerial('121450123', 'Gibson', { todayYear: 2026 });
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_yddd_ybrrr');
    expect(r!.decodedYear).toBe(2015);
  });

  it('9-digit simplified 2014-2019', () => {
    const r = matchSerial('150000123', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(2015);
    expect(r!.brandFormat).toBe('gibson_yy_sequential');
  });

  it('9-digit simplified 2019', () => {
    const r = matchSerial('190012345', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(2019);
    expect(r!.brandFormat).toBe('gibson_yy_sequential');
  });

  it('invalid day of year rejected', () => {
    const r = matchSerial('84000123', 'Gibson');
    expect(r).toBeNull();
  });

  it('day 000 rejected', () => {
    const r = matchSerial('80001234', 'Gibson');
    expect(r).toBeNull();
  });

  it('day 366 accepted', () => {
    const r = matchSerial('83661234', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(1981);
  });

  it('whitespace normalization', () => {
    const r = matchSerial('  82765501  ', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.serial).toBe('82765501');
  });

  it('3-digit too short rejected', () => {
    expect(matchSerial('123', 'Gibson')).toBeNull();
  });

  it('too long rejected', () => {
    expect(matchSerial('1234567890', 'Gibson')).toBeNull();
  });

  it('non-numeric rejected', () => {
    expect(matchSerial('8276550A', 'Gibson')).toBeNull();
  });

  it('pre-1977 4-digit', () => {
    const r = matchSerial('6370', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.serial).toBe('6370');
    expect(r!.brandFormat).toBe('gibson_pre1977');
    expect(r!.decodedYear).toBeNull();
  });

  it('pre-1977 5-digit', () => {
    const r = matchSerial('88177', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_pre1977');
  });

  it('pre-1977 7-digit', () => {
    const r = matchSerial('1234567', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.brandFormat).toBe('gibson_pre1977');
  });
});

describe('Gibson A-series hollowbody labels (1947-1961)', () => {
  it('A-100 = 1947 (start of series)', () => {
    const r = matchSerial('A100', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(1947);
    expect(r!.brandFormat).toBe('gibson_a_series');
  });

  it('A-6000 = 1950', () => {
    const r = matchSerial('A6000', 'Gibson');
    expect(r!.decodedYear).toBe(1950);
  });

  it('A-20500 = 1955 (orange label)', () => {
    const r = matchSerial('A20500', 'Gibson');
    expect(r!.decodedYear).toBe(1955);
  });

  it('A-36000 = 1961 (near end of A-series)', () => {
    const r = matchSerial('A36000', 'Gibson');
    expect(r!.decodedYear).toBe(1961);
  });

  it('A-serial out of documented range matches format with null year', () => {
    // A-37000 is past the final A-36147
    const r = matchSerial('A37000', 'Gibson');
    expect(r!.brandFormat).toBe('gibson_a_series');
    expect(r!.decodedYear).toBeNull();
  });
});

describe('Gibson FON letter-prefix (1952-1961)', () => {
  it('Z batch = 1952', () => {
    const r = matchSerial('Z22301', 'Gibson');
    expect(r).not.toBeNull();
    expect(r!.decodedYear).toBe(1952);
    expect(r!.brandFormat).toBe('gibson_fon_letter');
  });

  it('Y batch = 1953', () => {
    const r = matchSerial('Y223021', 'Gibson');
    expect(r!.decodedYear).toBe(1953);
    expect(r!.brandFormat).toBe('gibson_fon_letter');
  });

  it('V batch = 1956', () => {
    const r = matchSerial('V48678', 'Gibson');
    expect(r!.decodedYear).toBe(1956);
  });

  it('R batch = 1960', () => {
    const r = matchSerial('R678515', 'Gibson');
    expect(r!.decodedYear).toBe(1960);
  });

  it('Q batch = 1961 (last FON letter)', () => {
    const r = matchSerial('Q1234', 'Gibson');
    expect(r!.decodedYear).toBe(1961);
  });

  it('letter P (outside 1952-1961 chart) does not match FON rule', () => {
    // P isn't a documented FON year letter; should not match.
    expect(matchSerial('P12345', 'Gibson')).toBeNull();
  });
});

describe('Gibson 9-digit dual decode', () => {
  it('yddd_ybrrr only when yy out of range', () => {
    const m = matchSerial('012396456', 'Gibson', { listingYear: 2009 });
    expect(m).not.toBeNull();
    expect(m!.candidates.length).toBe(1);
    expect(m!.best.brandFormat).toBe('gibson_yddd_ybrrr');
    expect(m!.best.decodedYear).toBe(2009);
  });

  it('yy_sequential only when ddd invalid', () => {
    const m = matchSerial('140005521', 'Gibson', { listingYear: 2014 });
    expect(m).not.toBeNull();
    expect(m!.candidates.length).toBe(1);
    expect(m!.best.brandFormat).toBe('gibson_yy_sequential');
    expect(m!.best.decodedYear).toBe(2014);
  });

  it('structural invariant: no dual-decode conflicts possible', () => {
    let conflicts = 0;
    for (let yy = 14; yy <= 19; yy++) {
      const p1 = yy % 10;
      for (let p2 = 0; p2 <= 9; p2++) {
        for (let p3 = 0; p3 <= 9; p3++) {
          const ddd = p1 * 100 + p2 * 10 + p3;
          if (ddd >= 1 && ddd <= 366) conflicts++;
        }
      }
    }
    expect(conflicts).toBe(0);
  });
});

describe('Gibson 9-digit YDDDYBRRR gate (July 2005..today)', () => {
  it('a pre-2005 reading is refused: 521770239 no longer gives 1957', () => {
    expect(matchSerial('521770239', 'Gibson', { todayYear: 2026 })).toBeNull();
  });

  it('821654501 (would be 1985) is refused', () => {
    expect(matchSerial('821654501', 'Gibson', { todayYear: 2026 })).toBeNull();
  });

  it('a year after today is refused, and accepted once today reaches it', () => {
    expect(matchSerial('212370001', 'Gibson', { todayYear: 2026 })).toBeNull();
    const r = matchSerial('212370001', 'Gibson', { todayYear: 2027 });
    expect(r!.brandFormat).toBe('gibson_yddd_ybrrr');
    expect(r!.decodedYear).toBe(2027);
  });

  it('2005 is the first valid year', () => {
    const r = matchSerial('020050001', 'Gibson', { todayYear: 2026 });
    expect(r!.decodedYear).toBe(2005);
    expect(r!.brandFormat).toBe('gibson_yddd_ybrrr');
    expect(matchSerial('020040001', 'Gibson', { todayYear: 2026 })).toBeNull();
  });
});

describe('Gibson 8-digit factory gate (after 2005: Memphis, carved tops, Bozeman)', () => {
  it('20123456 with no model hint is refused (2023, not Memphis)', () => {
    expect(matchSerial('20123456', 'Gibson', { todayYear: 2026 })).toBeNull();
  });

  it('a Bozeman acoustic keeps the 8-digit decode', () => {
    for (const hint of [
      'J-45',
      'SJ-200',
      'Hummingbird',
      'Dove',
      'Songwriter',
      'L-00',
      'G-45',
      'Acoustic',
    ]) {
      const r = matchSerial('20123456', 'Gibson', { modelHint: hint, todayYear: 2026 });
      expect(r, hint).not.toBeNull();
      expect(r!.decodedYear).toBe(2023);
      expect(r!.brandFormat).toBe('gibson_yddd_yrrr');
    }
  });

  it('Memphis (sixth digit 7) keeps the decode through 2019', () => {
    const r = matchSerial('11523756', 'Gibson', { todayYear: 2026 });
    expect(r!.decodedYear).toBe(2013);
  });

  it('Memphis after 2019 is refused', () => {
    expect(
      matchSerial('21500704', 'Gibson', {
        listingYear: 2020,
        modelHint: 'ES-335',
        todayYear: 2026,
      }),
    ).toBeNull();
  });

  it('a 2005-or-earlier decode needs no factory signal', () => {
    expect(matchSerial('00100789', 'Gibson')!.decodedYear).toBe(2000);
    expect(matchSerial('01235501', 'Gibson')!.decodedYear).toBe(2005);
  });

  it('non-carved archtops (L-5S, L-4A) and plain models are refused', () => {
    for (const hint of ['L-5S', 'L-4A', 'ES-175', 'Les Paul Standard']) {
      expect(
        matchSerial('21071001', 'Gibson', { listingYear: 2021, modelHint: hint, todayYear: 2026 }),
        hint,
      ).toBeNull();
    }
  });
});

describe('Gibson carved top (2DDDYRRR)', () => {
  it('listing year picks 200Y vs 202Y', () => {
    const r = matchSerial('21071001', 'Gibson', {
      listingYear: 2021,
      modelHint: 'L-4 CES',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_carved_top');
    expect(r!.decodedYear).toBe(2021);
    expect(r!.decodedMonth).toBe(4);
    expect(r!.decodedDay).toBe(17);
    expect(r!.confidenceTier).toBe('high');

    const old = matchSerial('22921005', 'Gibson', {
      listingYear: 2001,
      modelHint: 'L-4 CES',
      todayYear: 2026,
    });
    expect(old!.decodedYear).toBe(2001);
    expect(old!.decodedMonth).toBe(10);
    expect(old!.decodedDay).toBe(19);
  });

  it('with no listing year and both decades possible, no year', () => {
    const r = matchSerial('21071001', 'Gibson', { modelHint: 'L-4 CES', todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_carved_top');
    expect(r!.decodedYear).toBeNull();
  });

  it('never after today: 202Y beyond todayYear leaves only 200Y', () => {
    const r = matchSerial('20197001', 'Gibson', { modelHint: 'LeGrande', todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_carved_top');
    expect(r!.decodedYear).toBe(2007);
    expect(r!.decodedMonth).toBe(1);
    expect(r!.decodedDay).toBe(19);
  });

  it('recognises the carved-top model list', () => {
    for (const hint of [
      'Super 400',
      'Byrdland',
      'Johnny Smith',
      'Tal Farlow',
      'Wes Montgomery L-5',
      'Citation',
      'ES-295',
      'L5',
    ]) {
      const r = matchSerial('21071001', 'Gibson', {
        listingYear: 2021,
        modelHint: hint,
        todayYear: 2026,
      });
      expect(r?.brandFormat, hint).toBe('gibson_carved_top');
    }
  });

  it('a serial starting 0 on a carved top uses the plain YDDDYRRR rule', () => {
    const r = matchSerial('00100789', 'Gibson', { modelHint: 'L-5 CES', todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_yddd_yrrr');
  });
});

describe('Gibson 1994 Centennial (94 + 6 digits)', () => {
  it("matchSerial('94006542','gibson') gives 1994 gibson_1994_centennial", () => {
    const r = matchSerial('94006542', 'gibson', { todayYear: 2026 });
    expect(r!.decodedYear).toBe(1994);
    expect(r!.brandFormat).toBe('gibson_1994_centennial');
    expect(r!.confidenceTier).toBe('high');
  });

  it('has no listing-year gate; a far listing year lowers the tier', () => {
    const r = matchSerial('94021555', 'Gibson', { listingYear: 2010, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_1994_centennial');
    expect(r!.confidenceTier).toBe('rejected');
  });
});

describe('Gibson Memphis ES (A0 + 4 digits), field evidence', () => {
  it('no listing year: Memphis ES, no year, capped at medium', () => {
    const r = matchSerial('A07179', 'Gibson', { modelHint: 'ES-345', todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_memphis_es');
    expect(r!.decodedYear).toBeNull();
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('a modern listing is Memphis ES at medium', () => {
    const r = matchSerial('A09952', 'Gibson', {
      listingYear: 2019,
      modelHint: 'ES-335',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_memphis_es');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('a listing dated 1961 or earlier keeps the A-series decode', () => {
    const r = matchSerial('A07179', 'Gibson', { listingYear: 1951, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_a_series');
    expect(r!.decodedYear).toBe(1951);
  });

  it('1962 already reads as Memphis ES', () => {
    const r = matchSerial('A07179', 'Gibson', { listingYear: 1962, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_memphis_es');
  });

  it('A-series labels without a leading zero are unaffected', () => {
    expect(matchSerial('A6000', 'Gibson')!.brandFormat).toBe('gibson_a_series');
  });
});

describe('Gibson historic ES reissue (A[2-5] + 4 digits on 1995+)', () => {
  it('A25123 on a 2010 listing is the ES-reissue format, no year', () => {
    const r = matchSerial('A25123', 'Gibson', { listingYear: 2010, todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_cs_es_reissue');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('high');
  });

  it('A55029 on a 2026 ES-345 listing', () => {
    const r = matchSerial('A55029', 'Gibson', {
      listingYear: 2026,
      modelHint: 'ES-345',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_cs_es_reissue');
  });

  it('1995 is the first reissue year; 1994 and undated stay A-series', () => {
    expect(matchSerial('A25123', 'Gibson', { listingYear: 1995 })!.brandFormat).toBe(
      'gibson_cs_es_reissue',
    );
    const vintage = matchSerial('A25123', 'Gibson', { listingYear: 1994 });
    expect(vintage!.brandFormat).toBe('gibson_a_series');
    expect(vintage!.decodedYear).toBe(1956);
    expect(matchSerial('A25123', 'Gibson')!.brandFormat).toBe('gibson_a_series');
  });
});

describe('Gibson Heritage series (batch letter A-K + 3 digits), field evidence', () => {
  it("matchSerial('K012','gibson',{listingYear:1982, modelHint:'Flying V'}) gives gibson_heritage", () => {
    const r = matchSerial('K012', 'gibson', {
      listingYear: 1982,
      modelHint: 'Flying V',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_heritage');
    expect(r!.decodedYear).toBeNull();
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('letters I-K are accepted (Blue Book A-K; ADR-4)', () => {
    for (const s of ['I123', 'J071', 'K999']) {
      const r = matchSerial(s, 'Gibson', {
        listingYear: 1982,
        modelHint: 'Moderne',
        todayYear: 2026,
      });
      expect(r?.brandFormat, s).toBe('gibson_heritage');
    }
  });

  it('letters past K are not Heritage-series batches', () => {
    expect(
      matchSerial('L012', 'Gibson', { listingYear: 1982, modelHint: 'Flying V', todayYear: 2026 }),
    ).toBeNull();
  });

  it('A185 on a Flying V with no listing year: Heritage, not a 1947 A-series label', () => {
    const r = matchSerial('A185', 'Gibson', { modelHint: 'Flying V', todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_heritage');
    expect(r!.decodedYear).toBeNull();
    expect(r!.confidenceTier).toBe('medium');
  });

  it('outside the 1980-85 window a Heritage-series model gives null', () => {
    expect(
      matchSerial('A185', 'Gibson', { listingYear: 2019, modelHint: 'Flying V', todayYear: 2026 }),
    ).toBeNull();
    expect(
      matchSerial('A071', 'Gibson', { listingYear: 1947, modelHint: 'Moderne', todayYear: 2026 }),
    ).toBeNull();
  });

  it('without a Heritage-series model, A185 stays an A-series label', () => {
    const r = matchSerial('A185', 'Gibson', { todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_a_series');
    expect(r!.decodedYear).toBe(1947);
  });
});

describe('Gibson Les Paul Classic year digit (1989-1999), field evidence', () => {
  it('59239 on a 1995 listing → 1995, capped at medium', () => {
    const r = matchSerial('59239', 'Gibson', {
      listingYear: 1995,
      modelHint: 'Les Paul Classic',
      todayYear: 2026,
    });
    expect(r!.brandFormat).toBe('gibson_lp_classic_1989_1999');
    expect(r!.decodedYear).toBe(1995);
    expect(r!.best.confidenceCap).toBe('medium');
    expect(r!.confidenceTier).toBe('medium');
  });

  it('04759 → 1990', () => {
    const r = matchSerial('04759', 'Gibson', {
      listingYear: 1990,
      modelHint: 'Les Paul Classic',
      todayYear: 2026,
    });
    expect(r!.decodedYear).toBe(1990);
    expect(r!.brandFormat).toBe('gibson_lp_classic_1989_1999');
  });

  it('Y=9 is 1999, or 1989 on a 1989 listing', () => {
    expect(matchSerial('9123', 'Gibson', { modelHint: 'Les Paul Classic' })!.decodedYear).toBe(
      1999,
    );
    expect(
      matchSerial('9123', 'Gibson', { listingYear: 1989, modelHint: 'Les Paul Classic' })!
        .decodedYear,
    ).toBe(1989);
  });

  it('6 digits with no listing year prefer the 2000-2014 reading (uncapped)', () => {
    const r = matchSerial('004811', 'Gibson', { modelHint: 'Les Paul Classic', todayYear: 2026 });
    expect(r!.brandFormat).toBe('gibson_lp_classic_2000_2014');
    expect(r!.decodedYear).toBe(2000);
    expect(r!.confidenceTier).toBe('high');
    expect(r!.candidates.map((c) => c.brandFormat)).toEqual([
      'gibson_lp_classic_1989_1999',
      'gibson_lp_classic_2000_2014',
    ]);
  });
});
