import express from "express";
import { getAllUser, getAUser, loginUser, myProfile, updateName, verifyUser } from "../controllers/user.js";
import { isAuth } from "../middlewares/isAuth.js";

const router = express.Router();

router.post("/login", loginUser);
router.post("/verify", verifyUser);
router.get("/me", isAuth, myProfile);
router.patch("/update-name", isAuth, updateName);
router.get("/users/all", isAuth, getAllUser);
router.get("/user/:id", getAUser);

export default router;