import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import {
    PAYMENT_METHODS,
} from "../constants/payment.constant.js";
import {
    MONEY_AMOUNT_PATTERN,
} from "../constants/money.constant.js";

// Danh sách phương thức thanh toán được database hỗ trợ
const paymentMethods = Object.values(PAYMENT_METHODS);
// Các thuộc tính phải được kiểm tra cùng nhau khi xác nhận thanh toán
const PAYMENT_CONFIRMATION_FIELDS = Object.freeze([
    "paymentMethod",
    "confirmedBy",
    "transactionCode",
]);
const Payment = sequelize.define(
  "Payment",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },

    invoiceId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      unique: true,
      references: {
        model: "invoices",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    // Phương thức thanh toán của hóa đơn
    paymentMethod: {
        type: DataTypes.ENUM(...paymentMethods),
        allowNull: false,

        validate: {
            isIn: {
                args: [paymentMethods],
                msg: "Phương thức thanh toán không hợp lệ.",
            },
        },
    },

    // Số tiền thực tế đã thanh toán theo đơn vị VNĐ
    amount: {
        type: DataTypes.DECIMAL(12, 0),
        allowNull: false,

        validate: {
            is: {
                args: MONEY_AMOUNT_PATTERN,
                msg: "Số tiền thanh toán phải là số nguyên không âm và không vượt quá 12 chữ số.",
            },
        },
    },

    // Mã giao dịch dùng để đối soát khoản thanh toán
    transactionCode: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: true,

        validate: {
            notEmpty: true,
            len: [1, 100],
        },
    },

    // Tài khoản xác nhận khoản thu thủ công
    // Thanh toán VNPay được hệ thống xác nhận tự động
    confirmedBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,

        references: {
            model: "users",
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

    paidAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "payments",
    timestamps: true,
    underscored: true,
    updatedAt: false,

    hooks: {
      beforeSave(payment, { fields }) {
        // Validator đọc cả instance, còn SQL chỉ ghi các cột trong fields.
        if (!fields) return;

        const changed = PAYMENT_CONFIRMATION_FIELDS.filter(
          (field) => payment.changed(field)
        );
        const writesConfirmation = payment.isNewRecord ||
          changed.some((field) => fields.includes(field));

        if (writesConfirmation && changed.some((field) => !fields.includes(field))) {
          throw new Error(
            "Phải lưu đầy đủ các thông tin xác nhận thanh toán đã thay đổi."
          );
        }
      },
    },

    // Kiểm tra tính nhất quán giữa phương thức và người xác nhận
    validate: {
        // Kiểm tra tính nhất quán của thông tin xác nhận thanh toán
        checkPaymentConfirmation() {
            // Với bản ghi đã tồn tại, chỉ kiểm tra khi thay đổi
            // một trong các thuộc tính liên quan đến xác nhận
            if (!this.isNewRecord) {
                const hasConfirmationChanges =
                    PAYMENT_CONFIRMATION_FIELDS.some(
                        (field) => this.changed(field)
                    );

                // Cho phép cập nhật ghi chú trên instance tải thiếu trường
                if (!hasConfirmationChanges) {
                    return;
                }

                // Phân biệt thuộc tính chưa được tải với giá trị NULL thực tế
                const hasMissingFields =
                    PAYMENT_CONFIRMATION_FIELDS.some(
                        (field) => this.getDataValue(field) === undefined
                    );

                if (hasMissingFields) {
                    throw new Error(
                        "Cần tải đầy đủ thông tin xác nhận trước khi cập nhật thanh toán."
                    );
                }
            }

            // Thanh toán qua VNPay do hệ thống xác nhận tự động
            if (this.paymentMethod === PAYMENT_METHODS.VNPAY) {
                if (this.confirmedBy != null) {
                    throw new Error(
                        "Thanh toán VNPay không được có người xác nhận thủ công."
                    );
                }

                if (
                    typeof this.transactionCode !== "string" ||
                    !this.transactionCode.trim()
                ) {
                    throw new Error(
                        "Thanh toán VNPay phải có mã giao dịch."
                    );
                }
            }

            // Thanh toán thủ công phải có tài khoản xác nhận
            if (
                this.paymentMethod === PAYMENT_METHODS.CASH ||
                this.paymentMethod === PAYMENT_METHODS.BANK_TRANSFER
            ) {
                if (this.confirmedBy == null) {
                    throw new Error(
                        "Thanh toán thủ công phải có người xác nhận."
                    );
                }
            }
        },
    },

    indexes: [
      {
        name: "idx_payments_paid_at",
        fields: ["paid_at"],
      },
      {
        name: "idx_payments_method_date",
        fields: ["payment_method", "paid_at"],
      },
    ],
  }
);

// Lưu phương thức cập nhật gốc của Sequelize
const originalPaymentUpdate = Payment.update;
const confirmationOptions = new Set([
    "where", "transaction", "logging", "benchmark", "validate",
]);

// Bảo vệ việc cập nhật từng phần các trường xác nhận thanh toán
Payment.update = async function (values, options = {}) {
    const updatesConfirmation =
        PAYMENT_CONFIRMATION_FIELDS.some(
            (field) => Object.hasOwn(values, field)
        );

    // Giữ nguyên cách cập nhật của Sequelize với các trường độc lập
    if (!updatesConfirmation) {
        return originalPaymentUpdate.call(
            this,
            values,
            options
        );
    }

    // Chỉ cho phép thay đổi thông tin xác nhận của một khoản thu
    const { where, logging, benchmark } = options;
    const id = where && Object.hasOwn(where, "id") ? where.id : undefined;

    if (
        !where ||
        Reflect.ownKeys(where).length !== 1 ||
        !["number", "string"].includes(typeof id) ||
        !/^[1-9]\d{0,9}$/.test(String(id)) ||
        Number(id) > 4294967295
    ) {
        throw new Error(
            "Cần cập nhật thông tin xác nhận theo một ID thanh toán hợp lệ."
        );
    }

    // Nhánh này dùng instance.update, không áp dụng tùy chọn cập nhật hàng loạt.
    for (const key of Reflect.ownKeys(options)) {
        if (!confirmationOptions.has(key)) {
            throw new Error(
                `Không hỗ trợ tùy chọn ${String(key)} khi cập nhật xác nhận thanh toán.`
            );
        }
    }

    const queryOptions = {};
    if (logging !== undefined) queryOptions.logging = logging;
    if (benchmark !== undefined) queryOptions.benchmark = benchmark;

    // Tải đầy đủ khoản thanh toán và khóa dòng trước khi cập nhật
    const updateWithLock = async (transaction) => {
        const payment = await this.findByPk(id, {
            ...queryOptions,
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        // Giữ định dạng kết quả cập nhật của Sequelize trên MariaDB
        if (!payment) {
            return [0];
        }

        // Cập nhật trên instance đầy đủ để validation liên trường
        // có đủ dữ liệu hiện tại và dữ liệu mới
        await payment.update(values, {
            ...queryOptions,
            transaction,
            // Luôn kiểm tra liên trường, kể cả khi bên gọi truyền validate: false.
            validate: true,
        });

        return [1];
    };

    // Sử dụng transaction hiện có nếu được truyền từ Service
    if (options.transaction) {
        return updateWithLock(options.transaction);
    }

    // Tạo transaction riêng khi chưa có giao dịch bên ngoài
    return this.sequelize.transaction(queryOptions, updateWithLock);
};

export default Payment;
