import { z } from "zod";
import { phoneSchema } from "../../validations/phone.validation.js";

//
export const lookupCustomerSchema = z.object({
    query: z.strictObject({
        phone: phoneSchema,
    }),
});