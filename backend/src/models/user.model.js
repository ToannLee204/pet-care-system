import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const User = sequelize.define(
    "User",
    {
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false,
        },

        email: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,

            validate: {
                isEmail: true,
                notEmpty: true,
            },
        },

        passwordHash: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },

        displayName: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },

        avatar: {
            type: DataTypes.STRING(500),
            allowNull: true,
        },

        role: {
            type: DataTypes.ENUM(
                "ADMIN",
                "STAFF",
                "CUSTOMER"
            ),
            allowNull: false,
            defaultValue: "CUSTOMER",
        },

        status: {
            type: DataTypes.ENUM(
                "ACTIVE",
                "LOCKED"
            ),
            allowNull: false,
            defaultValue: "ACTIVE",
        },
    },
    {
        tableName: "users",
        timestamps: true,
        underscored: true,
        paranoid: true,

        defaultScope: {
            attributes: {
                exclude: ["passwordHash"],
            },
        },

        scopes: {
            withPassword: {
                attributes: {
                    include: ["passwordHash"],
                },
            },
        },
    }
);

export default User;