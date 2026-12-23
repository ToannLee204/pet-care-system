"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("care_images", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            care_record_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,

                references: {
                    model: "care_records",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },

            image_url: {
                type: Sequelize.STRING(500),
                allowNull: false,
            },

            image_type: {
                type: Sequelize.ENUM(
                    "BEFORE",
                    "DURING",
                    "AFTER"
                ),
                allowNull: false,
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });

        // Tìm hình ảnh theo nhật ký và loại ảnh
        await queryInterface.addIndex("care_images", {
            fields: ["care_record_id", "image_type"],
            name: "idx_care_images_record_type",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("care_images");
    },
};
