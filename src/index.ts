// src/index.ts

import {
  runScenario1,
  runScenario4,
  runScenario7,
  runScenario8,
  runScenarioFlook,
} from "./scenarios/test-suite.js";

const scenarioArg = process.argv[2]?.toLowerCase();

const scenarios: Record<string, () => void> = {
  "1": runScenario1,
  "4": runScenario4,
  "7": runScenario7,
  "8": runScenario8,
  flook: runScenarioFlook,
};

if (!scenarioArg || !scenarios[scenarioArg]) {
  console.log(`
  Використання:
    npx tsx src/index.ts <scenario>

  Доступні сценарії:
    1      - Сценарій 1 (output1.txt): 1 процес читає сектор 100
    4      - Сценарій 4 (output4.txt): 2 процеси читають сектор 100 (дедуплікація I/O)
    7      - Сценарій 7 (output7.txt): 3 процеси, LOOK (track_read_max 1)
    8      - Сценарій 8 (output8.txt): 3 процеси, LOOK (track_read_max 2)
    flook  - Сценарій для Варіанту 4 (FLOOK: активна та відкладена черги)

  Приклад:
    npx tsx src/index.ts 4
  `);
  process.exit(1);
}

scenarios[scenarioArg]();
