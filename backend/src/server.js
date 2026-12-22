import app from "./app.js";
import env from "./config/environment.js";

const startServer = async () => {
    const server = app.listen(env.PORT, () => {
        console.log("====================================");
        console.log("Pet Care Service Management System");
        console.log(`Environment: ${env.NODE_ENV}`);
        console.log(`Server: http://localhost:${env.PORT}`);
        console.log(`API: http://localhost:${env.PORT}/api/v1`);
        console.log("====================================");
    });

    server.on("error", (error) => {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    });
};

startServer();