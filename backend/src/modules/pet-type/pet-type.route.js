import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import * as petTypeController from "./pet-type.controller.js";

const router = Router();

router.get(
    "/",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),
    petTypeController.getPetTypes
);

export default router;