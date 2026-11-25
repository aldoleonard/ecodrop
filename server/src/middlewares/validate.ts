import { NextFunction, Request, Response } from 'express';
import { AnyZodObject } from 'zod';

export function validate(schema: AnyZodObject) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!parsed.success) {
      next(parsed.error);
      return;
    }

    if (parsed.data.body !== undefined) req.body = parsed.data.body;
    if (parsed.data.query !== undefined) req.query = parsed.data.query;
    if (parsed.data.params !== undefined) req.params = parsed.data.params;
    next();
  };
}
