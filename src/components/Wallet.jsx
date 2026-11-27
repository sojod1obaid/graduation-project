import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { images } from "../assets/images.js";
import api from "../api.js";
import { getAuthToken } from "../utils/authStorage.js";
import "../assets/styles/Wallet.css";

const WALLET_ENDPOINT = "/wallet";
const TRANSACTIONS_ENDPOINT = "/wallet/transactions";
const DEPOSIT_ENDPOINT = "/wallet/deposit";

function Wallet() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [depositAmount, setDepositAmount] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  const fetchWalletData = async () => {
    try {
      const token = getAuthToken();

      if (!token) {
        navigate("/");
        return;
      }

      setLoading(true);

      const walletRes = await api.get(WALLET_ENDPOINT);
      const walletData = walletRes.data.data || walletRes.data;
      setBalance(walletData.balance ?? 0);

      try {
        const txRes = await api.get(TRANSACTIONS_ENDPOINT);
        const txData = txRes.data.data || txRes.data;
        setTransactions(Array.isArray(txData) ? txData : []);
      } catch (txError) {
        setTransactions([]);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        navigate("/");
      }
    } finally {
      setLoading(false);
    }
  };

  // إعادة جلب البيانات أو مراقبة تغيير اللغة لتحديث الواجهة فوراً
  useEffect(() => {
    fetchWalletData();
  }, [navigate, i18n.language]);

  const handleDeposit = async (e) => {
    e.preventDefault();

    const amount = parseFloat(depositAmount);
    if (!amount || amount <= 0) {
      setMessage({
        text: t(
          "deposit_invalid_error",
          i18n.language === "ar"
            ? "يرجى إدخال مبلغ صحيح للإيداع"
            : "Please enter a valid deposit amount",
        ),
        type: "error",
      });
      return;
    }

    try {
      setDepositLoading(true);
      setMessage({ text: "", type: "" });

      await api.post(DEPOSIT_ENDPOINT, { amount: amount });

      setMessage({
        text: t(
          "deposit_success_msg",
          i18n.language === "ar"
            ? "تم إيداع المبلغ بنجاح"
            : "Amount deposited successfully",
        ),
        type: "success",
      });
      setDepositAmount("");
      fetchWalletData();
    } catch (error) {
      setMessage({
        text:
          error.response?.data?.message ||
          t(
            "deposit_failed_error",
            i18n.language === "ar"
              ? "فشلت عملية الإيداع، يرجى المحاولة لاحقاً"
              : "Deposit failed, please try again later",
          ),
        type: "error",
      });
    } finally {
      setDepositLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="wallet-loading">
        {t(
          "loading",
          i18n.language === "ar" ? "جاري التحميل..." : "Loading...",
        )}
      </div>
    );
  }

  const isAr = i18n.language === "ar";

  return (
    <div className="wallet-page" dir={isAr ? "rtl" : "ltr"}>
      <div className="wallet-header-zone" dir={isAr ? "rtl" : "ltr"}>
        <button className="back-to-home-btn" onClick={() => navigate(-1)}>
          <img
            src={images.goOut || images.backicon}
            alt={t("back", isAr ? "عودة" : "Back")}
            style={{
              transform: !isAr ? "rotate(180deg)" : "none",
            }}
          />
        </button>

        <div className="header-text-block">
          <h2>{t("wallet_title", isAr ? "المحفظة" : "Wallet")}</h2>
          <p>
            {t(
              "wallet_subtitle",
              isAr
                ? "إدارة رصيدك وعمليات الشحن الخاصة بك"
                : "Manage your balance and top-up transactions",
            )}
          </p>
        </div>
      </div>

      <div className="balance-card-wrapper">
        <div className="balance-card-content">
          <div className="balance-info-side">
            <span>
              {t(
                "balance_available",
                isAr ? "الرصيد المتاح" : "Available Balance",
              )}
            </span>
            <h1 className="current-balance-amount" dir="ltr">
              {balance} $
            </h1>
          </div>
          <div className="balance-icon-side">
            <img
              src={images.mypalet}
              alt="Wallet Icon"
              className="wallet-card-big-icon"
            />
          </div>
        </div>
      </div>

      <div className="deposit-section">
        <h3>
          {t("deposit_funds", isAr ? "إيداع رصيد جديد" : "Deposit Funds")}
        </h3>
        <form onSubmit={handleDeposit} className="deposit-form">
          <div className="deposit-input-wrapper">
            <input
              type="number"
              placeholder={t(
                "deposit_placeholder",
                isAr ? "أدخل المبلغ (مثال: 50)" : "Enter amount (e.g. 50)",
              )}
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              min="1"
              step="any"
              disabled={depositLoading}
              required
            />
            <span className="currency-symbol">$</span>
          </div>
          <button
            type="submit"
            className="deposit-submit-btn"
            disabled={depositLoading}
          >
            {depositLoading
              ? t(
                  "depositing_status",
                  isAr ? "جاري الإيداع..." : "Depositing...",
                )
              : t(
                  "confirm_deposit",
                  isAr ? "تأكيد الإيداع" : "Confirm Deposit",
                )}
          </button>
        </form>

        {message.text && (
          <div
            className={`wallet-message ${
              message.type === "success" ? "msg-success" : "msg-error"
            }`}
          >
            {message.text}
          </div>
        )}
      </div>

      <div className="transactions-section">
        <h3>
          {t(
            "recent_transactions",
            isAr ? "سجل المعاملات الأخيرة" : "Recent Transactions",
          )}
        </h3>
        <div className="transactions-list">
          {transactions.length > 0 ? (
            transactions.map((txn) => {
              const isCredit =
                txn.transaction_type === "credit" ||
                txn.type === "charge" ||
                txn.type === "deposit";

              return (
                <div className="transaction-item-card" key={txn.id || txn._id}>
                  <div className="txn-left-details">
                    <div
                      className={`txn-icon-badge ${
                        isCredit ? "icon-charge" : "icon-pay"
                      }`}
                    >
                      {isCredit ? "➕" : "➖"}
                    </div>
                    <div className="txn-text-block">
                      <h4>
                        {isCredit
                          ? t(
                              "deposit_action",
                              isAr ? "عملية إيداع" : "Deposit Transaction",
                            )
                          : t(
                              "payment_action",
                              isAr ? "عملية دفع" : "Payment Transaction",
                            )}
                      </h4>
                      <span className="txn-date-id">
                        {t("txn_date", isAr ? "التاريخ" : "Date")}:{" "}
                        {txn.transaction_date || txn.date || ""} |{" "}
                        {t("txn_id", isAr ? "الرقم" : "ID")}: {txn.id}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`txn-right-amount ${
                      isCredit ? "amount-clean amount-green" : "amount-red"
                    }`}
                    dir="ltr"
                  >
                    {isCredit ? "+" : "-"} {txn.amount} $
                  </div>
                </div>
              );
            })
          ) : (
            <div className="no-transactions-placeholder">
              <p>
                {t(
                  "no_transactions",
                  isAr
                    ? "لا توجد معاملات سابقة مسجلة."
                    : "No previous transactions recorded.",
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Wallet;
