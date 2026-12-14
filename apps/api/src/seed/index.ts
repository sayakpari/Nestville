export interface SeedOptions {
  log?: (msg: string) => void;
}

/** Fills the database with demo data (implemented in Phase 3). Safe to re-run. */
export async function seedDatabase(_opts: SeedOptions = {}): Promise<void> {
  // Phase 3 adds institutions, users, properties, enquiries, agreements and reviews.
}
