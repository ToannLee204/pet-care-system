// Giá trị tiền tối đa được lưu bằng DECIMAL(12,0)
export const MAX_MONEY_AMOUNT = 999999999999;

// Chuỗi biểu diễn số tiền nguyên không âm, tối đa 12 chữ số
export const MONEY_AMOUNT_PATTERN = /^[0-9]{1,12}$/;