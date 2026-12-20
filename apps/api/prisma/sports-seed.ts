import { Prisma, PrismaClient, $Enums } from "@prisma/client";
import { resolveEventSelections } from "../src/sports/sports.engine";

interface LeagueConfig {
  sportCode: string;
  code: string;
  name: string;
  teams: string[];
  moneylineWays: 2 | 3;
  handicap: boolean;
  handicapLine: number;
  totalLine: number | null;
  totalLabel: string;
  durationMinutes: number;
}

const LEAGUES: LeagueConfig[] = [
  {
    sportCode: "FOOTBALL",
    code: "EPL",
    name: "Premier League",
    teams: ["Arsenal", "Aston Villa", "Brentford", "Chelsea", "Crystal Palace", "Everton", "Fulham", "Liverpool"],
    moneylineWays: 3,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "goals",
    durationMinutes: 120,
  },
  {
    sportCode: "FOOTBALL",
    code: "LA-LIGA",
    name: "La Liga",
    teams: ["Barcelona", "Real Madrid", "Atletico Madrid", "Sevilla", "Valencia", "Real Sociedad", "Villarreal", "Betis"],
    moneylineWays: 3,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "goals",
    durationMinutes: 120,
  },
  {
    sportCode: "FOOTBALL",
    code: "BUNDES",
    name: "Bundesliga",
    teams: ["Bayern", "Dortmund", "Leipzig", "Stuttgart", "Freiburg", "Leverkusen", "Frankfurt", "Hamburg"],
    moneylineWays: 3,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "goals",
    durationMinutes: 120,
  },
  {
    sportCode: "FOOTBALL",
    code: "SERIE-A",
    name: "Serie A",
    teams: ["Juventus", "Inter", "AC Milan", "Napoli", "Roma", "Lazio", "Atalanta", "Fiorentina"],
    moneylineWays: 3,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "goals",
    durationMinutes: 120,
  },
  {
    sportCode: "FOOTBALL",
    code: "MLS",
    name: "Major League Soccer",
    teams: ["Inter Miami", "LAFC", "Seattle", "Portland", "New York", "Atlanta", "Columbus", "Toronto"],
    moneylineWays: 3,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "goals",
    durationMinutes: 120,
  },
  {
    sportCode: "BASKETBALL",
    code: "NBA",
    name: "National Basketball Association",
    teams: ["Lakers", "Celtics", "Bulls", "Warriors", "Heat", "Nuggets", "Suns", "Mavericks"],
    moneylineWays: 2,
    handicap: true,
    handicapLine: 2.5,
    totalLine: 215.5,
    totalLabel: "points",
    durationMinutes: 150,
  },
  {
    sportCode: "BASKETBALL",
    code: "EUROLEAGUE",
    name: "EuroLeague",
    teams: ["Real Madrid", "Barcelona", "Panathinaikos", "Monaco", "Virtus Bologna", "Fenerbahce", "Partizan", "Zalgiris"],
    moneylineWays: 2,
    handicap: true,
    handicapLine: 2.5,
    totalLine: 155.5,
    totalLabel: "points",
    durationMinutes: 150,
  },
  {
    sportCode: "TENNIS",
    code: "WIMBLEDON",
    name: "Wimbledon",
    teams: ["Alcaraz", "Sinner", "Djokovic", "Medvedev", "Zverev", "Rune"],
    moneylineWays: 2,
    handicap: false,
    handicapLine: 0,
    totalLine: null,
    totalLabel: "games",
    durationMinutes: 180,
  },
  {
    sportCode: "TENNIS",
    code: "US-OPEN",
    name: "US Open",
    teams: ["Alcaraz", "Sinner", "Djokovic", "Medvedev", "Tsitsipas", "Fayer"],
    moneylineWays: 2,
    handicap: false,
    handicapLine: 0,
    totalLine: null,
    totalLabel: "games",
    durationMinutes: 180,
  },
  {
    sportCode: "CRICKET",
    code: "IPL",
    name: "Indian Premier League",
    teams: ["MI", "CSK", "RCB", "KKR", "SRH", "RR", "DC", "GT"],
    moneylineWays: 2,
    handicap: false,
    handicapLine: 0,
    totalLine: 150.5,
    totalLabel: "runs",
    durationMinutes: 180,
  },
  {
    sportCode: "CRICKET",
    code: "BBL",
    name: "Big Bash League",
    teams: ["Sydney Sixers", "Melbourne Stars", "Brisbane Heat", "Perth Scorchers", "Adelaide Strikers", "Hobart Hurricanes"],
    moneylineWays: 2,
    handicap: false,
    handicapLine: 0,
    totalLine: 140.5,
    totalLabel: "runs",
    durationMinutes: 180,
  },
  {
    sportCode: "BASEBALL",
    code: "MLB",
    name: "Major League Baseball",
    teams: ["Yankees", "Dodgers", "Cubs", "Red Sox", "Astros", "Phillies", "Mets", "Guardians"],
    moneylineWays: 2,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 8.5,
    totalLabel: "runs",
    durationMinutes: 180,
  },
  {
    sportCode: "ICE_HOCKEY",
    code: "NHL",
    name: "National Hockey League",
    teams: ["Maple Leafs", "Canucks", "Bruins", "Lightning", "Oilers", "Empire", "Prairie", "Pacific"],
    moneylineWays: 2,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 5.5,
    totalLabel: "goals",
    durationMinutes: 120,
  },
  {
    sportCode: "MMA",
    code: "UFC",
    name: "Ultimate Fighting Championship",
    teams: ["Ulcinar", "Usman", "Adesanya", "Prochazka", "Dupay", "Fury"],
    moneylineWays: 2,
    handicap: false,
    handicapLine: 0,
    totalLine: null,
    totalLabel: "rounds",
    durationMinutes: 60,
  },
  {
    sportCode: "ESPORTS",
    code: "LOL-WORLDS",
    name: "League of Legends World Championship",
    teams: ["T1", "Gen.G", "BLG", "JDG", "TES", "G2"],
    moneylineWays: 2,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "maps",
    durationMinutes: 120,
  },
  {
    sportCode: "ESPORTS",
    code: "CS2-MAJOR",
    name: "CS2 Major",
    teams: ["Vitality", "FaZe", "Natus Vincere", "Team Spirit", "Heroic", "MOUZ"],
    moneylineWays: 2,
    handicap: true,
    handicapLine: 1.5,
    totalLine: 2.5,
    totalLabel: "maps",
    durationMinutes: 120,
  },
  {
    sportCode: "AMERICAN_FOOTBALL",
    code: "NFL",
    name: "National Football League",
    teams: ["Chiefs", "Bills", "Ravens", "Lions", "49ers", "Texans", "Cowboys", "Packers"],
    moneylineWays: 3,
    handicap: true,
    handicapLine: 3,
    totalLine: 44.5,
    totalLabel: "points",
    durationMinutes: 180,
  },
];

const SPORTS: { code: string; name: string; sortOrder: number }[] = [
  { code: "FOOTBALL", name: "Football", sortOrder: 1 },
  { code: "BASKETBALL", name: "Basketball", sortOrder: 2 },
  { code: "TENNIS", name: "Tennis", sortOrder: 3 },
  { code: "CRICKET", name: "Cricket", sortOrder: 4 },
  { code: "BASEBALL", name: "Baseball", sortOrder: 5 },
  { code: "ICE_HOCKEY", name: "Ice Hockey", sortOrder: 6 },
  { code: "MMA", name: "MMA", sortOrder: 7 },
  { code: "ESPORTS", name: "Esports", sortOrder: 8 },
  { code: "AMERICAN_FOOTBALL", name: "American Football", sortOrder: 9 },
];

const TOTALS: Record<string, { min: number; max: number; increment: () => number }> = {
  FOOTBALL: { min: 0, max: 4, increment: () => 1 },
  BASKETBALL: { min: 120, max: 260, increment: () => (Math.random() < 0.7 ? 2 : 3) },
  TENNIS: { min: 0, max: 24, increment: () => 1 },
  CRICKET: { min: 60, max: 280, increment: () => 2 + Math.floor(Math.random() * 11) },
  BASEBALL: { min: 3, max: 15, increment: () => (Math.random() < 0.75 ? 1 : 2) },
  ICE_HOCKEY: { min: 0, max: 6, increment: () => 1 },
  MMA: { min: 0, max: 5, increment: () => 1 },
  ESPORTS: { min: 0, max: 3, increment: () => 1 },
  AMERICAN_FOOTBALL: { min: 10, max: 50, increment: () => [2, 3, 6, 7, 8][Math.floor(Math.random() * 5)] },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

function buildScorePlan(sportCode: string, durationMinutes: number, rng: () => number) {
  const config = TOTALS[sportCode] ?? { min: 0, max: 10, increment: () => 1 };
  const scores: { minute: number; team: "home" | "away"; value: number }[] = [];
  let total = 0;
  let guard = 0;
  while (total < config.max && guard < 400) {
    const value = Math.max(1, Math.min(config.increment(), config.max - total));
    if (value <= 0) break;
    total += value;
    scores.push({
      minute: 1 + Math.floor(rng() * (durationMinutes - 1)),
      team: rng() < 0.5 ? "home" : "away",
      value,
    });
    guard += 1;
  }
  if (total < config.min) {
    // Keep the display total in the expected band for low-scoring sports.
    while (total < config.min && guard < 400) {
      const value = 1;
      total += value;
      scores.push({ minute: 1 + Math.floor(rng() * (durationMinutes - 1)), team: rng() < 0.5 ? "home" : "away", value });
      guard += 1;
    }
  }
  scores.sort((a, b) => a.minute - b.minute);
  return { scores };
}

function scoresAt(plan: { scores: { minute: number; team: "home" | "away"; value: number }[] }, elapsedMinutes: number) {
  let home = 0;
  let away = 0;
  for (const score of plan.scores) {
    if (score.minute <= elapsedMinutes) {
      if (score.team === "home") home += score.value;
      else away += score.value;
    }
  }
  return { home, away };
}

function moneylineOdds(rng: () => number, ways: 2 | 3): { name: string; odds: number }[] {
  if (ways === 3) {
    return [
      { name: "Home", odds: round2(1.55 + rng() * 0.85) },
      { name: "Draw", odds: round2(3.1 + rng() * 1.6) },
      { name: "Away", odds: round2(2.9 + rng() * 3.2) },
    ];
  }
  const home = round2(1.5 + rng() * 1.1);
  const away = round2(1.75 + rng() * 2.8);
  return [
    { name: "Home", odds: Math.min(home, away - 0.05) },
    { name: "Away", odds: Math.max(away, home + 0.05) },
  ];
}

function totalOdds(rng: () => number): { name: string; odds: number }[] {
  return [
    { name: "Over", odds: round2(1.85 + rng() * 0.12) },
    { name: "Under", odds: round2(1.88 + rng() * 0.12) },
  ];
}

function handicapName(line: number): { home: string; away: string } {
  return { home: `Home -${line}`, away: `Away +${line}` };
}

export async function seedSports(prisma: PrismaClient): Promise<void> {
  const reset = process.argv.includes("--reset");
  if (reset) {
    await prisma.sportsEvent.deleteMany();
    await prisma.league.deleteMany();
    await prisma.sport.deleteMany();
  } else if ((await prisma.sportsEvent.count()) > 0) {
    console.log("Sports fixtures already exist; skipping sports seed. Use --reset to rebuild.");
    return;
  }

  const sportsById = new Map<string, string>();
  for (const sport of SPORTS) {
    const created = await prisma.sport.create({ data: sport });
    sportsById.set(sport.code, created.id);
  }

  const leaguesById = new Map<string, string>();
  for (const league of LEAGUES) {
    const created = await prisma.league.create({
      data: {
        code: league.code,
        name: league.name,
        sportId: sportsById.get(league.sportCode)!,
      },
    });
    leaguesById.set(league.code, created.id);
  }

  const now = Date.now();
  const durations: Record<string, number> = Object.fromEntries(
    LEAGUES.map((league) => [league.code, league.durationMinutes]),
  );
  const eventsPerLeague = 9;
  const eventIndex: { league: LeagueConfig; status: "FINISHED" | "IN_PROGRESS" | "SCHEDULED"; startTime: Date }[] = [];

  for (const league of LEAGUES) {
    for (let index = 0; index < eventsPerLeague; index += 1) {
      const slot = index % 3;
      const status = slot === 0 ? "FINISHED" : slot === 1 ? "IN_PROGRESS" : "SCHEDULED";
      const rng = mulberry32(hash(`${league.code}:${index}`));
      let startTime: Date;
      if (status === "FINISHED") {
        startTime = new Date(now - (2 + rng() * 9) * 24 * 60 * 60 * 1000);
      } else if (status === "IN_PROGRESS") {
        const elapsedMinutes = 5 + rng() * Math.min(90, (durations[league.code] ?? 120) - 10);
        startTime = new Date(now - elapsedMinutes * 60_000);
      } else {
        startTime = new Date(now + (10 + rng() * 7 * 24 * 60 * 60 * 1000));
      }
      eventIndex.push({ league, status, startTime });
    }
  }

  // Shuffle assignment so leagues do not run in strict status blocks.
  for (let index = eventIndex.length - 1; index > 0; index -= 1) {
    const rng = mulberry32(hash("shuffle:" + index));
    const swap = Math.floor(rng() * (index + 1));
    [eventIndex[index], eventIndex[swap]] = [eventIndex[swap], eventIndex[index]];
  }

  let createdEvents = 0;
  for (let index = 0; index < eventIndex.length; index += 1) {
    const entry = eventIndex[index];
    const league = entry.league;
    const rng = mulberry32(hash(`event:${index}`));
    const homeTeam = league.teams[Math.floor(rng() * league.teams.length)];
    let awayTeam = league.teams[Math.floor(rng() * league.teams.length)];
    let attempts = 0;
    while (awayTeam === homeTeam && attempts < 20) {
      awayTeam = league.teams[Math.floor(rng() * league.teams.length)];
      attempts += 1;
    }

    const plan = buildScorePlan(league.sportCode, league.durationMinutes, rng);
    const finalScores = scoresAt(plan, league.durationMinutes);
    const elapsedMinutes = entry.status === "FINISHED"
      ? league.durationMinutes
      : entry.status === "IN_PROGRESS"
        ? Math.max(0, (Date.now() - entry.startTime.getTime()) / 60_000)
        : 0;
    const liveScores = scoresAt(plan, Math.min(elapsedMinutes, league.durationMinutes));

    const markets: any[] = [];
    const moneyline = moneylineOdds(rng, league.moneylineWays);
    markets.push({
      id: `m-${index + 1}-MONEYLINE`,
      kind: "MONEYLINE",
      title: "Match result",
      line: null,
      selections: moneyline.map((selection, selectionIndex) => ({
        id: `m-${index + 1}-MONEYLINE-s${selectionIndex}`,
        name: selection.name,
        odds: new Prisma.Decimal(selection.odds.toFixed(2)),
      })),
    });
    if (league.handicap) {
      const handicap = handicapName(league.handicapLine);
      markets.push({
        id: `m-${index + 1}-HANDICAP`,
        kind: "HANDICAP",
        title: "Handicap",
        line: new Prisma.Decimal(league.handicapLine.toFixed(2)),
        selections: [
          {
            id: `m-${index + 1}-HANDICAP-s0`,
            name: handicap.home,
            odds: new Prisma.Decimal(round2(1.85 + rng() * 0.3).toFixed(2)),
          },
          {
            id: `m-${index + 1}-HANDICAP-s1`,
            name: handicap.away,
            odds: new Prisma.Decimal(round2(1.85 + rng() * 0.3).toFixed(2)),
          },
        ],
      });
    }
    if (league.totalLine !== null) {
      const totals = totalOdds(rng);
      markets.push({
        id: `m-${index + 1}-TOTAL`,
        kind: "TOTAL",
        title: `Total ${league.totalLabel}`,
        line: new Prisma.Decimal(league.totalLine.toFixed(2)),
        selections: [
          {
            id: `m-${index + 1}-TOTAL-s0`,
            name: `Over ${league.totalLine}`,
            odds: new Prisma.Decimal(totals[0].odds.toFixed(2)),
          },
          {
            id: `m-${index + 1}-TOTAL-s1`,
            name: `Under ${league.totalLine}`,
            odds: new Prisma.Decimal(totals[1].odds.toFixed(2)),
          },
        ],
      });
    }

    const status = entry.status;
    const resolved =
      status === "FINISHED"
        ? resolveEventSelections({
            markets: markets.map((market) => ({
              id: market.id,
              kind: market.kind as "MONEYLINE" | "HANDICAP" | "TOTAL",
              line: market.line === null ? null : Number(market.line),
              selections: market.selections.map((selection: { id: string; name: string }) => ({
                id: selection.id,
                name: selection.name,
              })),
            })),
            homeScore: finalScores.home,
            awayScore: finalScores.away,
            eventStatus: "FINISHED",
          })
        : new Map<string, "WON" | "LOST" | "PUSH" | "VOID">();
    const event = await prisma.sportsEvent.create({
      data: {
        id: `evt-${String(index + 1).padStart(4, "0")}`,
        leagueId: leaguesById.get(league.code)!,
        startTime: entry.startTime,
        durationMinutes: league.durationMinutes,
        status: status as $Enums.EventStatus,
        homeTeam,
        awayTeam,
        homeScore: status === "FINISHED" ? finalScores.home : status === "IN_PROGRESS" ? liveScores.home : 0,
        awayScore: status === "FINISHED" ? finalScores.away : status === "IN_PROGRESS" ? liveScores.away : 0,
        finishedAt: status === "FINISHED" ? new Date(entry.startTime.getTime() + league.durationMinutes * 60_000) : null,
        resultNote: status === "FINISHED" ? "Full time" : null,
        scorePlan: { scores: plan.scores },
      },
    });

    for (const market of markets) {
      const createdMarket = await prisma.sportsMarket.create({
        data: {
          id: market.id,
          eventId: event.id,
          kind: market.kind as $Enums.MarketKind,
          title: market.title,
          line: market.line,
          ...(status === "FINISHED" ? { status: "RESOLVED" as $Enums.MarketStatus } : {}),
        },
      });
      await Promise.all(
        market.selections.map((selection: { id: string; name: string; odds: Prisma.Decimal }) =>
          prisma.sportsSelection.create({
            data: {
              id: selection.id,
              marketId: createdMarket.id,
              name: selection.name,
              odds: selection.odds,
              result: resolved.get(selection.id) as "WON" | "LOST" | "PUSH" | "VOID" | undefined,
            },
          }),
        ),
      );
    }
    createdEvents += 1;
  }

  console.log(`Sports seed complete: ${SPORTS.length} sports, ${LEAGUES.length} leagues, ${createdEvents} events.`);
}

function hash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}