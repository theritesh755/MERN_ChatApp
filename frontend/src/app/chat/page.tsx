"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppData } from "@/context/AppContext";
import Loading from "@/components/Loading";

const ChatApp = () => {
    const { loading, isAuth, logout } = useAppData();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !isAuth) {
            router.replace("/login");
        }
    }, [loading, isAuth, router]);

    const handleLogout = () => {
        logout();
        router.replace("/login");
    };

    if (loading || !isAuth) return <Loading />;

    return (
        <div>
            <h1>ChatApp</h1>

            <button
                onClick={handleLogout}
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
            >
                Logout
            </button>
        </div>
    );
};

export default ChatApp;