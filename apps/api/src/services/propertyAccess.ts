import { isValidObjectId } from 'mongoose';
import type { Request } from 'express';
import { Property, type PropertyDoc } from '../models/Property.js';
import { HttpError, forbidden, notFound } from '../lib/httpError.js';

export function assertId(id: string, what = 'Property') {
  if (!isValidObjectId(id)) throw notFound(what);
}

/** Loads a property the current user may change: its owner, or an admin when allowed. */
export async function loadOwnedProperty(
  req: Request,
  { allowAdmin = false } = {},
): Promise<PropertyDoc> {
  const id = String(req.params.id);
  assertId(id);
  const p = await Property.findById(id);
  if (!p) throw notFound('Property');
  const user = req.user;
  if (!user) throw new HttpError(401, 'Please log in to continue');
  const isOwner = String(p.ownerId) === user.id;
  if (!isOwner && !(allowAdmin && user.role === 'admin'))
    throw forbidden('Only the owner of this property can do this');
  return p;
}
