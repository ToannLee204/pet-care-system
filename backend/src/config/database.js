import { Sequelize } from "sequelize";
import env from "./environment.js";

const sequelize = new Sequelize(
    env.DB_NAME,
    env.DB_USER,
    env.DB_PASSWORD,
    {
        host: env.DB_HOST,
        port: env.DB_PORT,
        dialect: "mysql",

        logging: false,

        timezone: "+07:00",

        define: {
            timestamps: true,
            underscored: true,
            freezeTableName: true,
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        },

        pool: {
            max: 10,
            min: 0,
            acquire: 30000,
            idle: 10000,
        },
    }
);

export const connectDatabase = async () => {
    try {
        await sequelize.authenticate();

        console.log("Database connected successfully");
        console.log(`Database name: ${env.DB_NAME}`);
    } catch (error) {
        console.error("Database connection failed:", error.message);
        throw error;
    }
};

export default sequelize;