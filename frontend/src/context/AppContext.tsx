
"use client";

import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import {toast} from "react-hot-toast";
import axios from "axios";
import Cookies from "js-cookie";
import {Toaster} from "react-hot-toast"

export const user_service = "http://localhost:5000";
export const chat_service = "http://localhost:5002";

// User interface
export interface User {
    _id: string;
    name: string;
    email: string;
}

// Chat interface
export interface Chat {
    _id: string;
    users: string[];
    latestMessage: {
        text: string;
        sender: string;
    };
    createdAt: string;
    updatedAt: string;
    unseenCount?: number;
}

// Chats interface
export interface Chats {
    _id: string;
    user: User;
    chat: Chat;
}

// App Context interface
interface AppContextType {
    user: User | null;
    loading: boolean;
    isAuth: boolean;
    setUser: React.Dispatch<React.SetStateAction<User | null>>;
    setIsAuth: React.Dispatch<React.SetStateAction<boolean>>;
    logout: () => void;
    fetchUsers:()=> Promise<void>
    fetchChats:()=>Promise<void>
    chats: Chats[] | null;
    users: User[] |null;
    setUsers: React.Dispatch<React.SetStateAction<User[] | null>>;
    setChats: React.Dispatch<React.SetStateAction<Chats[] | null>>
}

// Create Context
const AppContext = createContext<AppContextType | undefined>(undefined);

// Provider Props
interface AppProviderProps {
    children: ReactNode;
}

// App Provider
export const AppProvider: React.FC<AppProviderProps> = ({
    children,
}) => {
    const [user, setUser] = useState<User | null>(null);
    const [isAuth, setIsAuth] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(true);

    // Fetch logged-in user
    async function fetchUser(): Promise<void> {
        try {
            const token = Cookies.get("token");

            if (!token) {
                setUser(null);
                setIsAuth(false);
                return;
            }

            const { data } = await axios.get(
                `${user_service}/api/v1/me`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setUser(data.user);
            setIsAuth(true);

        } catch (error) {
            console.log("Fetch user error:", error);
            setUser(null);
            setIsAuth(false);
            Cookies.remove("token");
        } finally {
            setLoading(false);
        }
    }

    const logout = () => {
        Cookies.remove("token");
        setUser(null);
        setIsAuth(false);
        setChats([]);
        setUsers([]);
        toast.success("User Logged Out");
    };


    const [chats, setChats] = useState<Chats[] |null>(null);
    async function fetchChats() {
    const token = Cookies.get("token");

    if (!token) {
        setChats([]);
        return;
    }

    try {
        const { data } = await axios.get(
            `${chat_service}/api/v1/chat/all`,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        setChats(data.chats);
    } catch (error) {
        console.log("Fetch chats error:", error);
    }
}

const [users, setUsers] = useState<User[] | null>(null);

async function fetchUsers(){
    const token = Cookies.get("token")

    try{
        const {data} = await axios.get(`${user_service}/api/v1/users/all`,{
            headers:{
                Authorization:`Bearer ${token}`,
            },
        });

        setUsers(data.users);

    }catch(error){
        console.log(error);
    }
}
    

    useEffect(() => {
        fetchUser();
    }, []);

    useEffect(() => {
    if (isAuth) {
        fetchChats();
        fetchUsers();
    }else {
        setChats([]);
        setUsers([]);
    }
}, [isAuth]);


    return (
        <AppContext.Provider
            value={{
                user,
                setUser,
                isAuth,
                setIsAuth,
                loading,
                logout,
                fetchChats,
                fetchUsers,
                chats,
                users,
                setChats,
                setUsers
            }}
        >
            {children}
            <Toaster/>
        </AppContext.Provider>
    );
};

// Custom Hook
export const useAppData = (): AppContextType => {
    const context = useContext(AppContext);

    if (!context) {
        throw new Error(
            "useAppData must be used within AppProvider"
        );
    }

    return context;
};
