import app from "../fixtures/validation.app.js";

// Chỉ chạy khi kiểm thử bằng Postman trên máy cá nhân.
const port = 5050;
app.listen(port, "127.0.0.1", () => {
    console.log(`POST http://127.0.0.1:${port}/test/pets/25?preview=true`);
});
