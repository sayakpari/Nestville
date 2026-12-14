import { Types } from 'mongoose';
import { Review } from '../models/Review.js';
import { Property } from '../models/Property.js';

/** Recomputes ratingAvg / ratingCount from visible reviews. */
export async function recalcRating(propertyId: string | Types.ObjectId) {
  const id = new Types.ObjectId(String(propertyId));
  const [agg] = await Review.aggregate<{ avg: number; n: number }>([
    { $match: { propertyId: id, status: 'visible' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
  ]);
  await Property.updateOne(
    { _id: id },
    { $set: { ratingAvg: agg ? Math.round(agg.avg * 100) / 100 : 0, ratingCount: agg?.n ?? 0 } },
  );
}
