import express from "express";
import asyncHandler from "express-async-handler";
import { handleGithubPrEvent } from "../controllers/webhook.controller";
import { verifyGithubWebhook } from "../middleware/verify-github.middleware";

const router = express.Router();

// github pr events(for opened closed and updated status) trigger webhook 
router.post("/webhook/github/pr-events", asyncHandler(verifyGithubWebhook), asyncHandler(handleGithubPrEvent));

export default router;