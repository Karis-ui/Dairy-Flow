/** validate({ body, query, params }) with zod schemas. Parsed values replace the originals. */
export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.params) req.params = schemas.params.parse(req.params);
    if (schemas.query) {
      const parsed = schemas.query.parse(req.query);
      for (const k of Object.keys(req.query)) delete req.query[k];
      Object.assign(req.query, parsed);
    }
    if (schemas.body) req.body = schemas.body.parse(req.body);
    next();
  } catch (err) {
    next(err);
  }
};
