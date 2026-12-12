import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import userRouter from './routes/user.route.js';
import authRouter from './routes/auth.route.js'
import cookieParser from 'cookie-parser';
import listingRouter from './routes/listing.route.js';
import uploadRouter from './routes/upload.route.js';
import inquiryRouter from './routes/inquiry.route.js';
import aiRouter from './routes/ai.route.js';
import path from 'path';
import { existsSync } from 'node:fs';
dotenv.config();

mongoose.connect(process.env.MONGO).then(() => {
    console.log("Connected to MongoDB!");
}).catch((err) =>{
    console.log(err);
});

const __dirname = path.resolve();

const app = express();
app.use(express.json());

app.use(cookieParser());

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => {
    console.log('Server is running on port ' + port);
});

app.use("/api/user", userRouter);
app.use("/api/auth", authRouter);
app.use("/api/listing", listingRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/inquiry', inquiryRouter);
app.use('/api/ai', aiRouter);
app.get('/api/health', (req, res) => {
    const healthy = mongoose.connection.readyState === 1;
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'database unavailable' });
});
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'API route not found' }));

const clientDist = path.join(__dirname, 'client', 'dist');
if (existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => {
        res.sendFile(path.join(clientDist, 'index.html'));
    });
}

app.use((err, req, res, next) => {
    const statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : err.code === 11000 ? 409 : err.statusCode || (['ValidationError', 'CastError'].includes(err.name) ? 400 : 500);
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Images must be under 2 MB.' : err.code === 11000 ? 'That email address or username is already in use.' : err.message || 'Internal Server Error';
    return res.status(statusCode).json({
        success: false,
        statusCode,
        message,
    })
})
