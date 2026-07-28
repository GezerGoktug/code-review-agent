import dotenv from "dotenv"
import express from "express"
import cookieParser from "cookie-parser"
import cors from "cors"
import webhookRouter from "./routes/webhook.route";

dotenv.config();

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors());

app.use("/api", webhookRouter);

app.get("/health", async (req, res) => {
    res.json({ message: "Server succesfully running" }).status(200);
})  

const PORT = 5000;

app.listen(PORT, () => console.log(`Server successfully running at ${PORT} port`))