import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Customer = sequelize.define(
    "Customer",
    {
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false,
        },

        userId: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: true,
            unique: true,
        },

        fullName: {
            type: DataTypes.STRING(100),
            allowNull: false,

            validate: {
                notEmpty: true,
            },
        },

        phone: {
            type: DataTypes.STRING(20),
            allowNull: false,
            unique: true,

            validate: {
                notEmpty: true,
            },
        },

        email: {
            type: DataTypes.STRING(255),
            allowNull: true,

            validate: {
                isEmail: true,
            },
        },

        gender: {
            type: DataTypes.ENUM(
                "MALE",
                "FEMALE",
                "OTHER"
            ),
            allowNull: true,
        },

        dateOfBirth: {
            type: DataTypes.DATEONLY,
            allowNull: true,
        },

        address: {
            type: DataTypes.STRING(500),
            allowNull: true,
        },

        note: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    },
    {
        tableName: "customers",
        timestamps: true,
        underscored: true,
        paranoid: true,
    }
);

export default Customer;