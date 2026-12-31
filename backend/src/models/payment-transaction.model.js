import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

import {
    PAYMENT_TRANSACTION_STATUSES,
} from "../constants/payment.constant.js";
import {
    MONEY_AMOUNT_PATTERN,
} from "../constants/money.constant.js";

// Danh sách trạng thái giao dịch thanh toán hợp lệ
const transactionStatuses = Object.values(
    PAYMENT_TRANSACTION_STATUSES
);

// Lưu thông tin từng lần yêu cầu thanh toán trực tuyến
const PaymentTransaction = sequelize.define(
    "PaymentTransaction",
    {
        // Khóa chính của giao dịch
        id: {
            type: DataTypes.INTEGER.UNSIGNED,
            autoIncrement: true,
            primaryKey: true,
        },

        // Hóa đơn được yêu cầu thanh toán
        invoiceId: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: false,

            references: {
                model: "invoices",
                key: "id",
            },

            onUpdate: "CASCADE",
            onDelete: "RESTRICT",

            validate: {
                isInt: true,
                min: 1,
                max: 4294967295,
            },
        },

        // Mã yêu cầu thanh toán do hệ thống tạo
        txnRef: {
            type: DataTypes.STRING(100),
            allowNull: false,
            unique: "uq_pt_txn_ref",

            validate: {
                isAlphanumeric: true,
                len: [1, 100],
            },
        },

        // Số tiền yêu cầu thanh toán theo đơn vị VNĐ
        amount: {
            type: DataTypes.DECIMAL(12, 0),
            allowNull: false,

            validate: {
                is: {
                    args: MONEY_AMOUNT_PATTERN,
                    msg: "Số tiền giao dịch phải là số nguyên không âm và không vượt quá 12 chữ số.",
                },
            },
        },

        // Trạng thái xử lý giao dịch trong hệ thống
        status: {
            type: DataTypes.ENUM(...transactionStatuses),
            allowNull: false,

            defaultValue: PAYMENT_TRANSACTION_STATUSES.PENDING,

            validate: {
                isIn: {
                    args: [transactionStatuses],
                    msg: "Trạng thái giao dịch thanh toán không hợp lệ.",
                },
            },
        },

        // Mã giao dịch thực tế do VNPay cung cấp
        transactionNo: {
            type: DataTypes.STRING(100),
            allowNull: true,
            unique: "uq_pt_transaction_no",

            validate: {
                notEmpty: true,
                len: [1, 100],
            },
        },

        // Mã ngân hàng thực hiện thanh toán
        bankCode: {
            type: DataTypes.STRING(30),
            allowNull: true,

            validate: {
                notEmpty: true,
                len: [1, 30],
            },
        },

        // Mã phản hồi kết quả từ VNPay
        responseCode: {
            type: DataTypes.STRING(10),
            allowNull: true,

            validate: {
                notEmpty: true,
                len: [1, 10],
            },
        },

        // Trạng thái giao dịch do VNPay trả về
        transactionStatus: {
            type: DataTypes.STRING(10),
            allowNull: true,

            validate: {
                notEmpty: true,
                len: [1, 10],
            },
        },

        // Thời điểm yêu cầu thanh toán hết hiệu lực
        expiresAt: {
            type: DataTypes.DATE,
            allowNull: false,
        },

        // Thời điểm thanh toán thành công
        paidAt: {
            type: DataTypes.DATE,
            allowNull: true,
        },
    },
    {
        tableName: "payment_transactions",

        timestamps: true,
        underscored: true,

        indexes: [
            // Tra cứu giao dịch theo hóa đơn và trạng thái
            {
                name: "idx_pt_invoice_status",
                fields: ["invoice_id", "status"],
            },

            // Tra cứu giao dịch chờ thanh toán đã hết hạn
            {
                name: "idx_pt_status_expiry",
                fields: ["status", "expires_at"],
            },
        ],
    }
);

export default PaymentTransaction;