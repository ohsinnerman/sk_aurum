// Imported first by the API Worker: Workers forbid `new Function`, so Zod must not try its JIT fast path.
import { z } from "zod";

z.config({ jitless: true });
