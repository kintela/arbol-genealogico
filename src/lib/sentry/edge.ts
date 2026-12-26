import * as Sentry from "@sentry/nextjs";
import { baseOptions } from "./options";

// Runtime edge (rutas o middleware con runtime = "edge")
Sentry.init(baseOptions(process.env.VERCEL_ENV));
