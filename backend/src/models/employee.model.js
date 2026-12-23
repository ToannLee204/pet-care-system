import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Employee = sequelize.define(
    "Employee",
    {
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false,
        },

        userId: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: false,
            unique: true,
        },

        employeeCode: {
            type: DataTypes.STRING(20),
            allowNull: false,
            unique: true,

            validate: {
                notEmpty: true,
            },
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

        hireDate: {
            type: DataTypes.DATEONLY,
            allowNull: false,
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true,
        },

        status: {
            type: DataTypes.ENUM(
                "ACTIVE",
                "INACTIVE"
            ),
            allowNull: false,
            defaultValue: "ACTIVE",
        },
    },
    {
        tableName: "employees",
        timestamps: true,
        underscored: true,
        paranoid: true,
    }
);

export default Employee;