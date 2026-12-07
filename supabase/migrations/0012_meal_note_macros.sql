-- Optional rough macros on a typed-in meal (no recipe), e.g. eating out:
-- "Chipotle bowl" ~900 cal, 50 g protein. Counted in the day's totals. Blank = unknown.
alter table public.meal_slots
  add column calories integer check (calories is null or calories between 0 and 10000),
  add column protein integer check (protein is null or protein between 0 and 1000),
  add column carbs integer check (carbs is null or carbs between 0 and 1000),
  add column fat integer check (fat is null or fat between 0 and 1000);
