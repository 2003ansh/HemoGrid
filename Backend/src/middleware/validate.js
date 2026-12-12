import { ApiError } from '../utils/ApiError.js';

export function formatZodErrors(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      next(new ApiError(400, 'Validation failed', formatZodErrors(result.error)));
      return;
    }

    req.validated = result.data;
    next();
  };
}
