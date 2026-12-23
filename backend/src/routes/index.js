import express from "express";
import { sendSuccess } from "../utils/api-response.util.js";

const router = express.Router();

router.get("/health", (req, res) => {
  return sendSuccess(res, {
    message: "Pet Care API đang hoạt động",
    data: {
      status: "OK",
    },
  });
});

export default router;