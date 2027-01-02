// GET /api/einstellungen: die Vorgaben aus dem Admin für die öffentliche Seite (ohne Anmeldung lesbar, nie zwischengespeichert)
import {macheOeffentlich} from '../../lib/api.js';

export const onRequest = macheOeffentlich();
