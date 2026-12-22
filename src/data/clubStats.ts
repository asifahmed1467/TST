/**
 * REAL club data scraped from the club's public COBEG pages (Overview, Rankings, Round Stats, Match Stats, Table, Fixtures).
 * Snapshot taken 16 Dec 2026 - re-scrape to refresh. Per-player numbers live on each player's `record` in players.ts.
 * "Rounds" = official league/cup rounds. "Matches" = every match in the club's match history (rounds + friendlies).
 */
export interface RecordLine { played: number; wins: number; draws: number; losses: number; gf: number; ga: number; winRate: number; }
export interface SeasonLine extends RecordLine { season: number; }
export interface RankLine extends Omit<RecordLine, 'losses'> { label: string; rank: number; rating: number; }
export interface OpponentLine extends RecordLine { team: string; }
export interface ResultLine { outcome: 'win' | 'draw' | 'loss'; opponent: string; competition: string; us: number; them: number; }
export interface TableRow { pos: number; team: string; played: number; wins: number; draws: number; losses: number; gf: number; ga: number; gd: number; pts: number; }
export interface FixtureLine { date: string; competition: string; round: string; opponent: string; }

export const clubInfo = {
  "president": "এ.আর. রিফাত",
  "location": "Dhaka",
  "captain": "Mumtahinul Islam",
  "viceCaptain": "Loknath Sarkar Sajol",
  "premiumUntil": "Dec 30, 2026",
  "division": "ELITE",
  "motto": "Where Passion Meets Precision"
} as const;

export const clubRounds: RecordLine & { gfPerMatch: number; cleanSheets: number } = {
  "played": 310,
  "wins": 165,
  "draws": 32,
  "losses": 113,
  "gf": 1757,
  "ga": 1411,
  "winRate": 58.4,
  "gfPerMatch": 5.67,
  "cleanSheets": 29
};
export const clubMatches: RecordLine & { gfPerMatch: number; cleanSheets: number } = {
  "played": 5256,
  "wins": 2260,
  "draws": 804,
  "losses": 2192,
  "gf": 10334,
  "ga": 10167,
  "winRate": 50.6,
  "gfPerMatch": 2.0,
  "cleanSheets": 994
};

export const roundSeasons: SeasonLine[] = [
  {
    "season": 2027,
    "played": 60,
    "wins": 31,
    "draws": 6,
    "losses": 23,
    "gf": 320,
    "ga": 287,
    "winRate": 56.7
  },
  {
    "season": 2026,
    "played": 220,
    "wins": 126,
    "draws": 25,
    "losses": 69,
    "gf": 1327,
    "ga": 944,
    "winRate": 63.0
  },
  {
    "season": 2025,
    "played": 30,
    "wins": 8,
    "draws": 1,
    "losses": 21,
    "gf": 110,
    "ga": 180,
    "winRate": 28.3
  }
];
export const matchSeasons: SeasonLine[] = [
  {
    "season": 2027,
    "played": 792,
    "wins": 349,
    "draws": 113,
    "losses": 330,
    "gf": 1838,
    "ga": 1737,
    "winRate": 51.2
  },
  {
    "season": 2026,
    "played": 2548,
    "wins": 1236,
    "draws": 375,
    "losses": 937,
    "gf": 5503,
    "ga": 4772,
    "winRate": 55.9
  },
  {
    "season": 2025,
    "played": 276,
    "wins": 95,
    "draws": 33,
    "losses": 148,
    "gf": 365,
    "ga": 483,
    "winRate": 40.4
  },
  {
    "season": 2024,
    "played": 986,
    "wins": 348,
    "draws": 179,
    "losses": 459,
    "gf": 1520,
    "ga": 1841,
    "winRate": 44.4
  },
  {
    "season": 2023,
    "played": 409,
    "wins": 139,
    "draws": 71,
    "losses": 199,
    "gf": 660,
    "ga": 816,
    "winRate": 42.7
  },
  {
    "season": 2021,
    "played": 245,
    "wins": 93,
    "draws": 33,
    "losses": 119,
    "gf": 448,
    "ga": 518,
    "winRate": 44.7
  }
];
export const clubRankings: RankLine[] = [
  {
    "label": "All-time",
    "rank": 59,
    "played": 280,
    "wins": 155,
    "draws": 30,
    "gf": 1635,
    "ga": 1251,
    "winRate": 60.7,
    "rating": 1262.43
  },
  {
    "label": "Season 2027",
    "rank": 97,
    "played": 60,
    "wins": 29,
    "draws": 5,
    "gf": 308,
    "ga": 307,
    "winRate": 52.5,
    "rating": 1027.51
  },
  {
    "label": "Season 2026",
    "rank": 52,
    "played": 220,
    "wins": 126,
    "draws": 25,
    "gf": 1327,
    "ga": 944,
    "winRate": 63.0,
    "rating": 1293.65
  }
];
export const topOpponents: OpponentLine[] = [
  {
    "team": "El Madridista Chittagong",
    "played": 6,
    "wins": 2,
    "draws": 0,
    "losses": 4,
    "gf": 31,
    "ga": 36,
    "winRate": 33.3
  },
  {
    "team": "Dhaka Thunder Fc",
    "played": 6,
    "wins": 1,
    "draws": 1,
    "losses": 4,
    "gf": 23,
    "ga": 36,
    "winRate": 25.0
  },
  {
    "team": "Veins of steel",
    "played": 5,
    "wins": 4,
    "draws": 1,
    "losses": 0,
    "gf": 35,
    "ga": 18,
    "winRate": 90.0
  },
  {
    "team": "Los supremos",
    "played": 5,
    "wins": 4,
    "draws": 0,
    "losses": 1,
    "gf": 31,
    "ga": 7,
    "winRate": 80.0
  },
  {
    "team": "El Galacticos",
    "played": 5,
    "wins": 1,
    "draws": 1,
    "losses": 3,
    "gf": 20,
    "ga": 31,
    "winRate": 30.0
  },
  {
    "team": "Rangpur Riot Starters",
    "played": 5,
    "wins": 1,
    "draws": 1,
    "losses": 3,
    "gf": 20,
    "ga": 27,
    "winRate": 30.0
  },
  {
    "team": "Bbc United Fc",
    "played": 4,
    "wins": 4,
    "draws": 0,
    "losses": 0,
    "gf": 28,
    "ga": 14,
    "winRate": 100.0
  },
  {
    "team": "90 Minutes Fc",
    "played": 4,
    "wins": 3,
    "draws": 1,
    "losses": 0,
    "gf": 26,
    "ga": 14,
    "winRate": 87.5
  },
  {
    "team": "East Bengal Efootball Club",
    "played": 4,
    "wins": 3,
    "draws": 1,
    "losses": 0,
    "gf": 30,
    "ga": 11,
    "winRate": 87.5
  },
  {
    "team": "The Enigmatic Elite",
    "played": 4,
    "wins": 3,
    "draws": 1,
    "losses": 0,
    "gf": 24,
    "ga": 18,
    "winRate": 87.5
  },
  {
    "team": "Dark Giants Of Pes",
    "played": 4,
    "wins": 2,
    "draws": 1,
    "losses": 1,
    "gf": 29,
    "ga": 15,
    "winRate": 62.5
  },
  {
    "team": "Bmg Official",
    "played": 4,
    "wins": 1,
    "draws": 2,
    "losses": 1,
    "gf": 20,
    "ga": 21,
    "winRate": 50.0
  }
];
export const recentResults: ResultLine[] = [
  {
    "outcome": "win",
    "opponent": "Pes Alchemist Efc",
    "competition": "CR7 LEGACY CUP BY EOB • Matchday 4",
    "us": 5,
    "them": 1
  },
  {
    "outcome": "draw",
    "opponent": "The White Walkers",
    "competition": "CR7 LEGACY CUP BY EOB • Matchday 3",
    "us": 6,
    "them": 6
  },
  {
    "outcome": "win",
    "opponent": "The Magpies Png",
    "competition": "CR7 LEGACY CUP BY EOB • Matchday 2",
    "us": 6,
    "them": 4
  },
  {
    "outcome": "win",
    "opponent": "Ultras",
    "competition": "CR7 LEGACY CUP BY EOB • Matchday 1",
    "us": 8,
    "them": 2
  },
  {
    "outcome": "win",
    "opponent": "Undefeated Warriors Of Pes",
    "competition": "CR7 LEGACY CUP BY EOB • Matchday 5",
    "us": 10,
    "them": 2
  },
  {
    "outcome": "win",
    "opponent": "Elite Eleven",
    "competition": "Legends Cup S2 • GRP5-R17",
    "us": 6,
    "them": 3
  },
  {
    "outcome": "draw",
    "opponent": "90 Minutes Fc",
    "competition": "Legends Cup S2 • GRP5-R15",
    "us": 4,
    "them": 4
  },
  {
    "outcome": "win",
    "opponent": "Unmaad efc",
    "competition": "Legends Cup S2 • GRP5-R16",
    "us": 5,
    "them": 3
  },
  {
    "outcome": "win",
    "opponent": "Red Aliens Cf",
    "competition": "eFootball League Division 5 • Round 10",
    "us": 6,
    "them": 3
  },
  {
    "outcome": "loss",
    "opponent": "Bmg Official",
    "competition": "Legends Cup S2 • GRP5-R9",
    "us": 3,
    "them": 7
  },
  {
    "outcome": "loss",
    "opponent": "Phoenix force efootball Club",
    "competition": "Legends Cup S2 • GRP5-R11",
    "us": 3,
    "them": 6
  },
  {
    "outcome": "win",
    "opponent": "Genz Gamers",
    "competition": "Legends Cup S2 • GRP5-R13",
    "us": 8,
    "them": 4
  }
];
export const groupTable: { competition: string; group: string; rows: TableRow[] } = {
  "competition": "CR7 Legacy Cup by EOB",
  "group": "Group 8",
  "rows": [
    {
      "pos": 1,
      "team": "The Scouts Of Titans",
      "played": 5,
      "wins": 4,
      "draws": 1,
      "losses": 0,
      "gf": 35,
      "ga": 15,
      "gd": 20,
      "pts": 13
    },
    {
      "pos": 2,
      "team": "The White Walkers",
      "played": 5,
      "wins": 4,
      "draws": 1,
      "losses": 0,
      "gf": 35,
      "ga": 17,
      "gd": 18,
      "pts": 13
    },
    {
      "pos": 3,
      "team": "Al Ettihad Efc",
      "played": 4,
      "wins": 4,
      "draws": 0,
      "losses": 0,
      "gf": 27,
      "ga": 12,
      "gd": 15,
      "pts": 12
    },
    {
      "pos": 4,
      "team": "Sports Arena Efc",
      "played": 4,
      "wins": 3,
      "draws": 0,
      "losses": 1,
      "gf": 29,
      "ga": 13,
      "gd": 16,
      "pts": 9
    },
    {
      "pos": 5,
      "team": "Phoenix Garden",
      "played": 4,
      "wins": 2,
      "draws": 0,
      "losses": 2,
      "gf": 21,
      "ga": 18,
      "gd": 3,
      "pts": 6
    },
    {
      "pos": 6,
      "team": "Undefeated Warriors Of Pes",
      "played": 4,
      "wins": 2,
      "draws": 0,
      "losses": 2,
      "gf": 20,
      "ga": 22,
      "gd": -2,
      "pts": 6
    },
    {
      "pos": 7,
      "team": "Ultras",
      "played": 5,
      "wins": 2,
      "draws": 0,
      "losses": 3,
      "gf": 19,
      "ga": 32,
      "gd": -13,
      "pts": 6
    },
    {
      "pos": 8,
      "team": "Efootball Rangers Bd",
      "played": 5,
      "wins": 2,
      "draws": 0,
      "losses": 3,
      "gf": 20,
      "ga": 35,
      "gd": -15,
      "pts": 6
    },
    {
      "pos": 9,
      "team": "Invincible Bengal Fc",
      "played": 5,
      "wins": 1,
      "draws": 1,
      "losses": 3,
      "gf": 22,
      "ga": 25,
      "gd": -3,
      "pts": 4
    },
    {
      "pos": 10,
      "team": "The Magpies Png",
      "played": 5,
      "wins": 1,
      "draws": 1,
      "losses": 3,
      "gf": 21,
      "ga": 30,
      "gd": -9,
      "pts": 4
    },
    {
      "pos": 11,
      "team": "Obsidian Efootball Club",
      "played": 2,
      "wins": 1,
      "draws": 0,
      "losses": 1,
      "gf": 12,
      "ga": 9,
      "gd": 3,
      "pts": 3
    },
    {
      "pos": 12,
      "team": "Brahmanbaria Pes Club",
      "played": 3,
      "wins": 1,
      "draws": 0,
      "losses": 2,
      "gf": 11,
      "ga": 14,
      "gd": -3,
      "pts": 3
    },
    {
      "pos": 13,
      "team": "Pes Alchemist Efc",
      "played": 5,
      "wins": 1,
      "draws": 0,
      "losses": 4,
      "gf": 21,
      "ga": 27,
      "gd": -6,
      "pts": 3
    },
    {
      "pos": 14,
      "team": "Universe Of Brothers",
      "played": 3,
      "wins": 0,
      "draws": 0,
      "losses": 3,
      "gf": 9,
      "ga": 21,
      "gd": -12,
      "pts": 0
    },
    {
      "pos": 15,
      "team": "Royal Bengal Efc Rbefc",
      "played": 1,
      "wins": 0,
      "draws": 0,
      "losses": 1,
      "gf": 0,
      "ga": 12,
      "gd": -12,
      "pts": 0
    }
  ]
};
export const upcomingFixtures: FixtureLine[] = [
  {
    "date": "20 Dec",
    "competition": "CR7 Legacy Cup by EOB",
    "round": "Matchday 7",
    "opponent": "Invincible Bengal Fc"
  },
  {
    "date": "21 Dec",
    "competition": "CR7 Legacy Cup by EOB",
    "round": "Matchday 14",
    "opponent": "Sports Arena Efc"
  },
  {
    "date": "22 Dec",
    "competition": "CR7 Legacy Cup by EOB",
    "round": "Matchday 9",
    "opponent": "Phoenix Garden"
  },
  {
    "date": "25 Dec",
    "competition": "eFootball League Division 5",
    "round": "Round 14",
    "opponent": "Club De Lynx"
  }
];

export interface TransferEntry {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  player: string;
  team: 'Main' | 'Legend' | 'Academy';
  number: number;
  /** transfer = joined the club; unregister = left. */
  type: 'transfer' | 'unregister';
  /** Previous club, when the player came from another club. */
  from?: string;
}

export interface ClubNewsItem {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  title: string;
  summary: string;
}

/** COBEG Transfers tab, newest first (snapshot 16 Dec 2026). */
export const transferHistory: TransferEntry[] = [
  {
    "date": "2026-12-14",
    "player": "Mahin Rahman",
    "team": "Main",
    "number": 15,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-12-12",
    "player": "Jaki Khan",
    "team": "Main",
    "number": 15,
    "type": "unregister"
  },
  {
    "date": "2026-11-15",
    "player": "Nayeem Ahmed",
    "team": "Main",
    "number": 27,
    "type": "transfer",
    "from": "Shock The System"
  },
  {
    "date": "2026-11-15",
    "player": "Emtiaz Ahmed",
    "team": "Main",
    "number": 27,
    "type": "transfer",
    "from": "Al Ettihad Efc"
  },
  {
    "date": "2026-11-13",
    "player": "Asif Ahmed",
    "team": "Legend",
    "number": 29,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-10-24",
    "player": "Ashikul Haque Ashike",
    "team": "Legend",
    "number": 38,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-10-24",
    "player": "Junaid Khan Atik",
    "team": "Main",
    "number": 37,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-10-24",
    "player": "Junaid Khan Atik",
    "team": "Legend",
    "number": 35,
    "type": "unregister"
  },
  {
    "date": "2026-10-15",
    "player": "Dip Sen Pranto",
    "team": "Main",
    "number": 36,
    "type": "transfer"
  },
  {
    "date": "2026-10-11",
    "player": "Meherab Talukder",
    "team": "Main",
    "number": 5,
    "type": "unregister"
  },
  {
    "date": "2026-10-09",
    "player": "Pantho Micheal Rodrigues",
    "team": "Main",
    "number": 13,
    "type": "transfer"
  },
  {
    "date": "2026-10-09",
    "player": "Sabab",
    "team": "Main",
    "number": 7,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-10-02",
    "player": "Junaid Khan Atik",
    "team": "Legend",
    "number": 35,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-10-02",
    "player": "Sayeem Ahammed",
    "team": "Legend",
    "number": 35,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-10-01",
    "player": "Tamim Talha Saad",
    "team": "Main",
    "number": 21,
    "type": "transfer"
  },
  {
    "date": "2026-09-30",
    "player": "Sabab",
    "team": "Main",
    "number": 18,
    "type": "unregister"
  },
  {
    "date": "2026-09-29",
    "player": "Sabab",
    "team": "Main",
    "number": 18,
    "type": "transfer",
    "from": "Empire Of Brothers"
  },
  {
    "date": "2026-09-29",
    "player": "Turjo Chowdhury",
    "team": "Legend",
    "number": 18,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-09-29",
    "player": "Arafat Islam",
    "team": "Legend",
    "number": 33,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-09-29",
    "player": "J.M. Ifthakharul Islam Shajan",
    "team": "Main",
    "number": 23,
    "type": "transfer",
    "from": "Fearless extreme Attackers"
  },
  {
    "date": "2026-09-20",
    "player": "Ankon Peter Gomes",
    "team": "Main",
    "number": 34,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-09-20",
    "player": "Kawsar Jahan Murad",
    "team": "Legend",
    "number": 34,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-09-09",
    "player": "Affan Raiyan Siddiqui",
    "team": "Main",
    "number": 24,
    "type": "transfer"
  },
  {
    "date": "2026-09-09",
    "player": "Mahfuzur Midul",
    "team": "Main",
    "number": 24,
    "type": "unregister"
  },
  {
    "date": "2026-08-29",
    "player": "Mohammed Raihan",
    "team": "Main",
    "number": 3,
    "type": "transfer"
  },
  {
    "date": "2026-08-27",
    "player": "Imtiaz khan",
    "team": "Main",
    "number": 3,
    "type": "unregister"
  },
  {
    "date": "2026-08-23",
    "player": "Md. Shamim Hasan Sagor",
    "team": "Main",
    "number": 32,
    "type": "transfer"
  },
  {
    "date": "2026-08-23",
    "player": "Fahim Ahmed Burhan",
    "team": "Main",
    "number": 32,
    "type": "transfer"
  },
  {
    "date": "2026-08-15",
    "player": "Prince Tirtho Sikdar",
    "team": "Main",
    "number": 12,
    "type": "transfer",
    "from": "Comilla Conquerors"
  },
  {
    "date": "2026-07-30",
    "player": "Abu Naeem",
    "team": "Legend",
    "number": 31,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-07-30",
    "player": "Raisul Islam Sakib",
    "team": "Main",
    "number": 2,
    "type": "transfer"
  },
  {
    "date": "2026-07-29",
    "player": "S.K. Kiron",
    "team": "Legend",
    "number": 22,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-07-29",
    "player": "Aklas Hosen",
    "team": "Legend",
    "number": 30,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-06-24",
    "player": "Ashikul Haque Ashike",
    "team": "Main",
    "number": 29,
    "type": "transfer",
    "from": "Pes Superstarz"
  },
  {
    "date": "2026-06-24",
    "player": "Ashikul Haque Ashike",
    "team": "Legend",
    "number": 5,
    "type": "unregister"
  },
  {
    "date": "2026-06-02",
    "player": "Sabab",
    "team": "Main",
    "number": 29,
    "type": "unregister"
  },
  {
    "date": "2026-05-23",
    "player": "Rudro Roy",
    "team": "Main",
    "number": 23,
    "type": "unregister"
  },
  {
    "date": "2026-05-23",
    "player": "Ashikul Haque Ashike",
    "team": "Legend",
    "number": 5,
    "type": "transfer",
    "from": "Pes Superstarz"
  },
  {
    "date": "2026-05-21",
    "player": "Meherab Talukder",
    "team": "Main",
    "number": 5,
    "type": "transfer"
  },
  {
    "date": "2026-05-20",
    "player": "Shariful Islam",
    "team": "Main",
    "number": 5,
    "type": "transfer"
  },
  {
    "date": "2026-05-20",
    "player": "Muhammad Arafat",
    "team": "Main",
    "number": 30,
    "type": "unregister"
  },
  {
    "date": "2026-05-20",
    "player": "Mahin Rahman",
    "team": "Main",
    "number": 5,
    "type": "unregister"
  },
  {
    "date": "2026-05-02",
    "player": "Sabab",
    "team": "Main",
    "number": 29,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-05-02",
    "player": "Basar Sorkar",
    "team": "Main",
    "number": 34,
    "type": "unregister"
  },
  {
    "date": "2026-04-30",
    "player": "Mahfuzur Midul",
    "team": "Main",
    "number": 24,
    "type": "transfer"
  },
  {
    "date": "2026-04-06",
    "player": "Abdullah Al Foysal",
    "team": "Main",
    "number": 8,
    "type": "transfer",
    "from": "Desert Falcon Fc"
  },
  {
    "date": "2026-04-04",
    "player": "Sabab",
    "team": "Main",
    "number": 23,
    "type": "unregister"
  },
  {
    "date": "2026-03-29",
    "player": "Sayeed Al Masum",
    "team": "Main",
    "number": 1,
    "type": "transfer"
  },
  {
    "date": "2026-03-26",
    "player": "Prince Tirtho Sikdar",
    "team": "Main",
    "number": 1,
    "type": "unregister"
  },
  {
    "date": "2026-03-09",
    "player": "Abdullah Al Foysal",
    "team": "Main",
    "number": 8,
    "type": "unregister"
  },
  {
    "date": "2026-02-09",
    "player": "Naimur Rashid Bhuiyan",
    "team": "Main",
    "number": 9,
    "type": "transfer"
  },
  {
    "date": "2026-02-09",
    "player": "Alam Pranto",
    "team": "Main",
    "number": 9,
    "type": "unregister"
  },
  {
    "date": "2026-01-25",
    "player": "Ashfat Sarker Sabab",
    "team": "Main",
    "number": 23,
    "type": "transfer"
  },
  {
    "date": "2026-01-25",
    "player": "Kawsar Jahan Murad",
    "team": "Main",
    "number": 23,
    "type": "transfer"
  },
  {
    "date": "2026-01-25",
    "player": "Jaki Khan",
    "team": "Main",
    "number": 15,
    "type": "transfer",
    "from": "Forca Barca efootball Club"
  },
  {
    "date": "2026-01-25",
    "player": "Anaytul Islam",
    "team": "Main",
    "number": 31,
    "type": "unregister"
  },
  {
    "date": "2026-01-23",
    "player": "Somrat Sarkar",
    "team": "Main",
    "number": 15,
    "type": "unregister"
  },
  {
    "date": "2026-01-23",
    "player": "Rudro Roy",
    "team": "Main",
    "number": 23,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2026-01-17",
    "player": "Mashrafi Khan Hadid",
    "team": "Main",
    "number": 29,
    "type": "unregister"
  },
  {
    "date": "2026-01-17",
    "player": "Arafat Islam",
    "team": "Academy",
    "number": 32,
    "type": "unregister"
  },
  {
    "date": "2026-01-11",
    "player": "Arafat Islam",
    "team": "Main",
    "number": 18,
    "type": "transfer"
  },
  {
    "date": "2025-12-28",
    "player": "Nafiul Islam Pranto",
    "team": "Academy",
    "number": 45,
    "type": "unregister"
  },
  {
    "date": "2025-12-21",
    "player": "Imtiaz khan",
    "team": "Main",
    "number": 3,
    "type": "transfer"
  },
  {
    "date": "2025-12-03",
    "player": "Shahadat Abir",
    "team": "Main",
    "number": 23,
    "type": "unregister"
  },
  {
    "date": "2025-11-14",
    "player": "Az Shaun",
    "team": "Main",
    "number": 24,
    "type": "unregister"
  },
  {
    "date": "2025-11-07",
    "player": "Opu Barman",
    "team": "Main",
    "number": 14,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-11-07",
    "player": "Opu Barman",
    "team": "Legend",
    "number": 3,
    "type": "unregister"
  },
  {
    "date": "2025-11-05",
    "player": "Opu Barman",
    "team": "Legend",
    "number": 3,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-10-29",
    "player": "Jonak",
    "team": "Main",
    "number": 14,
    "type": "unregister"
  },
  {
    "date": "2025-10-23",
    "player": "Kabir Ahamed Sajib",
    "team": "Main",
    "number": 25,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-09-14",
    "player": "Basar Sorkar",
    "team": "Main",
    "number": 34,
    "type": "transfer",
    "from": "Warriors of football universe"
  },
  {
    "date": "2025-09-10",
    "player": "Anaytul Islam",
    "team": "Main",
    "number": 31,
    "type": "transfer"
  },
  {
    "date": "2025-09-08",
    "player": "Muhammad Arafat",
    "team": "Main",
    "number": 30,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-09-08",
    "player": "Muhammad Arafat",
    "team": "Academy",
    "number": 52,
    "type": "unregister"
  },
  {
    "date": "2025-09-08",
    "player": "Mashrafi Khan Hadid",
    "team": "Main",
    "number": 29,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-09-08",
    "player": "Mashrafi Khan Hadid",
    "team": "Academy",
    "number": 39,
    "type": "unregister"
  },
  {
    "date": "2025-09-08",
    "player": "Injamul Hoque",
    "team": "Main",
    "number": 28,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-09-08",
    "player": "Md Faisal Rb",
    "team": "Main",
    "number": 17,
    "type": "transfer",
    "from": "The Scouts Of Titans"
  },
  {
    "date": "2025-09-08",
    "player": "Md Faisal Rb",
    "team": "Academy",
    "number": 36,
    "type": "unregister"
  }
];

/** COBEG "Club News / Latest Stories", newest first (snapshot 16 Dec 2026). */
export const clubNews: ClubNewsItem[] = [
  {
    "date": "2026-12-12",
    "title": "Fahim Ahmed Burhan Reaches 50 Career Wins",
    "summary": "Fahim Ahmed Burhan reaches 50 career wins for The scouts of titans, with all-time #3031 and 2027 #1092 data showing why this milestone carries real competitive."
  },
  {
    "date": "2026-11-28",
    "title": "Loknath Sarkar Sajol Reaches 250 Career Wins",
    "summary": "Loknath Sarkar Sajol reaches 250 career wins for The scouts of titans, with all-time #297 and 2027 #2071 data showing why this milestone carries real competiti."
  },
  {
    "date": "2026-11-28",
    "title": "Nayeem Ahmed Reaches 100 Career Wins",
    "summary": "Nayeem Ahmed reaches 100 career wins for The scouts of titans, with all-time #1364 and 2027 #796 data showing why this milestone carries real competitive."
  },
  {
    "date": "2026-11-24",
    "title": "Loknath Sarkar Sajol Reaches 1000 Career Goals",
    "summary": "Loknath Sarkar Sajol reaches 1000 career goals for The scouts of titans, with all-time #318 and 2027 #2884 data showing why this milestone carries real."
  },
  {
    "date": "2026-10-26",
    "title": "Abdullah Al Foysal Reaches 150 Career Wins",
    "summary": "Abdullah Al Foysal reaches 150 career wins for The scouts of titans, with all-time #507 and 2027 #1689 data showing why this milestone carries real competitive."
  },
  {
    "date": "2026-10-18",
    "title": "Razzake Shah Rifat Reaches 1000 Career Goals",
    "summary": "Razzake Shah Rifat reaches 1000 career goals for The scouts of titans, with all-time #539 and 2027 #1826 data showing why this milestone carries real competiti."
  }
];
