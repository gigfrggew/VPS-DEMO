import express from "express"
import cors from "cors"

const app = express();

app.use(express.json())
app.use(cors(
    {
        origin: [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://189.72.188.202:5173/"
        ],
        credentials:true,
        methods:["GET","POST"],
        allowedHeaders:["Content-Type","Authorization"]
    }
))

app.get("/api/message", (req, res) => {
    res.json({ message: "hello from chai code server" })
})

const PORT = 4000;
app.listen(PORT,"0.0.0.0", () => console.log(`server is running at http://localhost:${PORT}`))