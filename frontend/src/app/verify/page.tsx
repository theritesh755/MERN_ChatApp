"use client";

import React, { Suspense } from "react";
import Loading from "@/components/Loading";
import VerifyOtp from "@/components/verifyOtp";

const VerifyPage = () => {
    return (
        <Suspense fallback={<Loading />}>
            <VerifyOtp />
        </Suspense>
    );
};

export default VerifyPage;
