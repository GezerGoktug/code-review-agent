import express from "express";
import asyncHandler from "express-async-handler";
import { handleGithubWebhook } from "../controllers/webhook.controller";
import { verifyGithubWebhook } from "../middleware/verify-github.middleware";

const router = express.Router();

// github pr events(for opened closed and updated status) trigger webhook 
router.post("/webhook/github", asyncHandler(verifyGithubWebhook), asyncHandler(handleGithubWebhook));

export default router;