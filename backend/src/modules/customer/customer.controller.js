import { sendSuccess } from "../../utils/api-response.util.js";
import * as customerService from "./customer.service.js";

//
export async function lookupCustomer(req, res) {
    res.set("Cache-Control", "no-store");

    const customer = await customerService.lookupCustomer(
        req.validated.query.phone
    );

    return sendSuccess(res, {
        message: "Tra cứu khách hàng thành công",
        data: customer,
    });
}