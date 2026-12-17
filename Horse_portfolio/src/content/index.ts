// The single source for all portfolio text, projects and links. Edit portfolio.json; this validates it at build time.
import raw from './portfolio.json';
import { portfolioSchema } from './schema';

export const portfolio = portfolioSchema.parse(raw);
