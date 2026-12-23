"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("reviews", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            appointment_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                unique: true,

                references: {
                    model: "appointments",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            created_by: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            rating: {
                type: Sequelize.TINYINT.UNSIGNED,
                allowNull: false,
            },

            comment: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            reply: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            replied_by: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            replied_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },

            is_visible: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal(
                    "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
                ),
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        // Giới hạn số sao từ 1 đến 5
        await queryInterface.sequelize.query(`
            ALTER TABLE reviews
            ADD CONSTRAINT chk_reviews_rating
            CHECK (rating BETWEEN 1 AND 5)
        `);

        // Hỗ trợ hiển thị đánh giá công khai
        await queryInterface.addIndex("reviews", {
            fields: ["is_visible", "created_at"],
            name: "idx_reviews_visible_created",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("reviews");
    },
};