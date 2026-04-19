module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"], // SDK 50+ ไม่ต้องใช้ "expo-router/babel"
    plugins: [
      ["module-resolver", { root: ["."], alias: { "@": "./" } }]
      // "react-native-reanimated/plugin", // ถ้าใช้ค่อยปลดคอมเมนต์ และวางเป็น plugin สุดท้าย
    ],
  };
};
