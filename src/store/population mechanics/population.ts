import type { Person } from '../../types';

// Population rules. One year is TURNS_PER_YEAR turns; people age, die, and have
// children once per year.
export const TURNS_PER_YEAR = 10;

// Most people a settlement can hold. Births stop at this cap.
export const POPULATION_CAP = 100;

// Year number for a turn (turn 1-10 is year 1).
export function yearForTurn(turn: number): number {
  return Math.floor((turn - 1) / TURNS_PER_YEAR) + 1;
}

// Men aged 16-45 are the military-age pool. Only they can join armies.
export const MILITARY_AGE_MIN = 16;
export const MILITARY_AGE_MAX = 45;

// Working age (farms count these people as workers).
export const WORKING_AGE_MIN = 15;
export const WORKING_AGE_MAX = 64;

// Women aged 16-40 can have children.
export const FERTILE_AGE_MIN = 16;
export const FERTILE_AGE_MAX = 40;

// Chance that a fertile woman has a child in a given year.
export const BIRTH_CHANCE_PER_YEAR = 0.2;
// Half of all births are female.
export const FEMALE_BIRTH_SHARE = 0.5;

export function isMilitaryMan(person: Person): boolean {
  return (
    person.sex === 'male' &&
    person.age >= MILITARY_AGE_MIN &&
    person.age <= MILITARY_AGE_MAX
  );
}

export function isWorker(person: Person): boolean {
  return person.age >= WORKING_AGE_MIN && person.age <= WORKING_AGE_MAX;
}

export function countMilitaryMen(people: Person[]): number {
  return people.filter(isMilitaryMan).length;
}

export function countWorkers(people: Person[]): number {
  return people.filter(isWorker).length;
}

// Chance of dying in a given year. Infants and the very old are most at risk.
export function mortalityChance(age: number): number {
  if (age <= 1) return 0.05;
  return Math.min(0.95, 0.004 + 0.00025 * Math.exp(0.09 * age));
}

// Advances the population by one year, in place: everyone ages, some die,
// and fertile women may have children.
export function advancePopulationOneYear(
  people: Person[],
  newId: () => string,
): { births: number; deaths: number } {
  for (const person of people) person.age += 1;

  let deaths = 0;
  for (let i = people.length - 1; i >= 0; i--) {
    if (Math.random() < mortalityChance(people[i].age)) {
      people.splice(i, 1);
      deaths += 1;
    }
  }

  const mothers = people.filter(
    (p) => p.sex === 'female' && p.age >= FERTILE_AGE_MIN && p.age <= FERTILE_AGE_MAX,
  ).length;
  let births = 0;
  for (let i = 0; i < mothers; i++) {
    if (people.length >= POPULATION_CAP) break;
    if (Math.random() < BIRTH_CHANCE_PER_YEAR) {
      people.push({
        id: newId(),
        sex: Math.random() < FEMALE_BIRTH_SHARE ? 'female' : 'male',
        age: 0,
      });
      births += 1;
    }
  }

  return { births, deaths };
}

// Removes one military-age man (he joins the army). Returns false if none is left.
export function takeMilitaryMan(people: Person[]): boolean {
  const index = people.findIndex(isMilitaryMan);
  if (index === -1) return false;
  people.splice(index, 1);
  return true;
}

// Removes every military-age man (used when a garrison is destroyed).
export function removeMilitaryMen(people: Person[]): void {
  for (let i = people.length - 1; i >= 0; i--) {
    if (isMilitaryMan(people[i])) people.splice(i, 1);
  }
}

// Removes random people, e.g. when a settlement starves.
export function removeRandomPeople(people: Person[], count: number): number {
  let removed = 0;
  while (removed < count && people.length > 0) {
    const index = Math.floor(Math.random() * people.length);
    people.splice(index, 1);
    removed += 1;
  }
  return removed;
}
