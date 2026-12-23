import { sequelize } from "../../src/models/index.js";

const testModels = async () => {
    try {
        await sequelize.authenticate();

        console.log("Database connected successfully");

        console.log("\n========== MODELS ==========");

        const models = Object.values(sequelize.models);

        for (const model of models) {
            console.log(`Model: ${model.name}`);
            console.log(`Table: ${model.getTableName()}`);

            const associations = Object.keys(model.associations);

            console.log("Associations:", associations);

            await model.findOne();

            console.log("Query: OK");
            console.log("----------------------------");
        }

        console.log(`Total models: ${models.length}`);
        console.log("All models checked successfully");
    } catch (error) {
        console.error("Model test failed:", error.message);

        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
};

testModels();