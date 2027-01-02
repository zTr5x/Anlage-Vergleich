// GET/PUT /api/admin/einstellungen: nur für den Besitzer; das Access-Token wird hier selbst geprüft (lib/zugang.js)
import {macheAdmin} from '../../../lib/api.js';

export const onRequest = macheAdmin();
