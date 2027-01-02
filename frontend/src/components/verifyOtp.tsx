
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, ArrowRight, Loader2 } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import Cookies from "js-cookie";
import { useAppData } from "@/context/AppContext";
import Loading from "@/components/Loading";
import toast from "react-hot-toast";

const API_URL = "http://localhost:5000/api/v1";

const VerifyOtp = () => {
    const [otp, setOtp] = useState<string[]>([
        "", "", "", "", "", ""
    ]);

    const {
        isAuth,
        setIsAuth,
        setUser,
        loading: userLoading,
    } = useAppData();

    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [resendLoading, setResendLoading] = useState<boolean>(false);
    const [timer, setTimer] = useState<number>(60);

    const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

    const router = useRouter();
    const searchParams = useSearchParams();

    const email = searchParams.get("email") || "";
    const otpString = otp.join("");

    // OTP countdown
    useEffect(() => {
        if (timer <= 0) return;

        const interval = setInterval(() => {
            setTimer((prev) => prev - 1);
        }, 1000);

        return () => clearInterval(interval);
    }, [timer]);

    // Handle OTP input
    const handleInputChange = (
        index: number,
        value: string
    ): void => {
        if (!/^\d*$/.test(value) || value.length > 1) return;

        const newOtp = [...otp];
        newOtp[index] = value;

        setOtp(newOtp);
        setError("");

        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    // Handle backspace and arrow keys
    const handleKeyDown = (
        index: number,
        e: React.KeyboardEvent<HTMLInputElement>
    ): void => {
        if (e.key === "Backspace" && !otp[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }

        if (e.key === "ArrowLeft" && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }

        if (e.key === "ArrowRight" && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    // Handle OTP paste
    const handlePaste = (
        e: React.ClipboardEvent<HTMLInputElement>
    ): void => {
        e.preventDefault();

        const pastedData = e.clipboardData.getData("text");
        const digits = pastedData.replace(/\D/g, "").slice(0, 6);

        if (!digits) return;

        const newOtp = ["", "", "", "", "", ""];

        digits.split("").forEach((digit, index) => {
            newOtp[index] = digit;
        });

        setOtp(newOtp);
        setError("");

        inputRefs.current[digits.length - 1]?.focus();
    };

    // Verify OTP
    const handleSubmit = async (
        e: React.FormEvent<HTMLFormElement>
    ): Promise<void> => {
        e.preventDefault();

        if (!email) {
            setError("Email is missing. Please login again.");
            router.push("/login");
            return;
        }

        if (otpString.length !== 6) {
            setError("Please enter all 6 digits.");
            return;
        }

        setLoading(true);
        setError("");

        try {
            const { data } = await axios.post(
                `${API_URL}/verify`,
                {
                    email,
                    otp: otpString,
                }
            );

            Cookies.set("token", data.token, {
                expires: 15,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/",
            });

            // Update global authentication state
            setUser(data.user);
            setIsAuth(true);

            setOtp(["", "", "", "", "", ""]);
            toast.success("User verified");

            router.replace("/chat");

        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                setError(
                    error.response?.data?.message ||
                    "Verification failed. Please try again."
                );
            } else {
                setError("Something went wrong.");
            }
        } finally {
            setLoading(false);
        }
    };

    // Resend OTP
    const handleResendOtp = async (): Promise<void> => {
        if (!email) {
            setError("Email is missing.");
            return;
        }

        setResendLoading(true);
        setError("");

        try {
            const { data } = await axios.post(
                `${API_URL}/send-otp`,
                { email }
            );

            setOtp(["", "", "", "", "", ""]);
            setTimer(60);

            inputRefs.current[0]?.focus();

            toast.success(data.message || "OTP sent successfully.");

        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                setError(
                    error.response?.data?.message ||
                    "Failed to resend OTP."
                );
            } else {
                setError("Something went wrong.");
            }
        } finally {
            setResendLoading(false);
        }
    };

// Redirect authenticated users
useEffect(() => {
    if (!userLoading && isAuth) {
        router.replace("/chat");
    }
}, [userLoading, isAuth, router]);

// Show loading while checking authentication or redirecting
if (userLoading || isAuth) {
    return <Loading />;
}

    return (
        <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
            <div className="max-w-md w-full">
                <div className="bg-gray-800 border border-gray-700 rounded-lg p-8">

                    <div className="text-center mb-8">
                        <div className="mx-auto w-20 h-20 bg-blue-600 rounded-lg flex items-center justify-center mb-6">
                            <Lock size={40} className="text-white" />
                        </div>

                        <h1 className="text-3xl font-bold text-white mb-3">
                            Verify Your Email
                        </h1>

                        <p className="text-gray-300 text-lg">
                            We have sent a 6-digit code to
                        </p>

                        <p className="text-blue-400 font-medium break-all">
                            {email}
                        </p>
                    </div>

                    <form
                        className="space-y-6"
                        onSubmit={handleSubmit}
                    >
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-3">
                                Verification Code
                            </label>

                            <div className="flex justify-center gap-2 sm:gap-3">
                                {otp.map((digit, index) => (
                                    <input
                                        key={index}
                                        ref={(el) => {
                                            inputRefs.current[index] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete={
                                            index === 0
                                                ? "one-time-code"
                                                : "off"
                                        }
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) =>
                                            handleInputChange(
                                                index,
                                                e.target.value
                                            )
                                        }
                                        onKeyDown={(e) =>
                                            handleKeyDown(index, e)
                                        }
                                        onPaste={
                                            index === 0
                                                ? handlePaste
                                                : undefined
                                        }
                                        className="w-10 h-12 sm:w-12 sm:h-14 text-center text-xl font-bold border-2 border-gray-600 rounded-lg bg-gray-700 text-white focus:border-blue-500 focus:outline-none transition"
                                    />
                                ))}
                            </div>
                        </div>

                        {error && (
                            <div className="bg-red-900/50 border border-red-700 rounded-lg p-3">
                                <p className="text-red-300 text-sm text-center">
                                    {error}
                                </p>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading || otpString.length !== 6}
                            className="w-full bg-blue-600 text-white py-4 px-6 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                        >
                            <div className="flex items-center justify-center gap-2">
                                {loading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Lock className="w-5 h-5" />
                                )}

                                <span>
                                    {loading ? "Verifying..." : "Verify"}
                                </span>

                                {!loading && (
                                    <ArrowRight className="w-5 h-5" />
                                )}
                            </div>
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <p className="text-gray-400 text-sm mb-4">
                            Didn't receive the code?
                        </p>

                        {timer > 0 ? (
                            <p className="text-gray-400 text-sm">
                                Resend code in{" "}
                                <span className="text-blue-400 font-semibold">
                                    {timer}s
                                </span>
                            </p>
                        ) : (
                            <button
                                type="button"
                                onClick={handleResendOtp}
                                disabled={resendLoading}
                                className="text-blue-400 hover:text-blue-300 font-medium text-sm disabled:opacity-50"
                            >
                                {resendLoading
                                    ? "Sending..."
                                    : "Resend Code"}
                            </button>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
};

export default VerifyOtp;
