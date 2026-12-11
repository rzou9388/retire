import { defineComponent } from "vue";
import { convertToTodaysDollars } from "../calculator.js";

export default defineComponent({
  name: "YearlyTab",
  props: ["state", "actions"],
  methods: {
    toDisplayDollar(amount, yearly, year = yearly.year, fractionDigits = 0) {
      const adjustedAmount = this.state.showTodaysDollars
        ? convertToTodaysDollars(amount, year, this.state.data.inflation)
        : amount;
      return this.actions.toDollar(adjustedAmount, fractionDigits);
    },
    getTaxTooltip(yearly) {
      return [
        `Federal income tax: ${this.toDisplayDollar(yearly.ordinaryIncomeTax, yearly)}`,
        `FICA: ${this.toDisplayDollar(yearly.fica, yearly)}`,
        `Capital gains tax: ${this.toDisplayDollar(yearly.capitalGainTax, yearly)}`,
        `NIIT: ${this.toDisplayDollar(yearly.niit, yearly)}`,
        `State tax: ${this.toDisplayDollar(yearly.stateTax, yearly)}`,
        `Total: ${this.toDisplayDollar(yearly.tax, yearly)}`,
      ].join("\n");
    },
    getTotalIncome(yearly) {
      return (
        yearly.salary +
        yearly.ss +
        yearly.rmd +
        yearly.investmentContribution +
        yearly.investmentReturn +
        yearly.pretaxReturn +
        yearly.rothReturn
      );
    },
    getTotalExpenses(yearly) {
      return yearly.spending + yearly.tax + yearly.medicare;
    },
    getNetWorthPercentage(amount, yearly) {
      if (yearly.yearEndNetWorth <= 0) return "N/A (net worth is not positive)";
      return this.actions.toPercent(
        (amount / yearly.yearEndNetWorth) * 100,
      );
    },
    getIncomeTooltip(yearly) {
      return [
        `Salary: ${this.toDisplayDollar(yearly.salary, yearly)}`,
        `Social Security: ${this.toDisplayDollar(yearly.ss, yearly)}`,
        `Required Minimum Distribution: ${this.toDisplayDollar(yearly.rmd, yearly)}`,
        `One-time income: ${this.toDisplayDollar(yearly.investmentContribution, yearly)}`,
        `Tax-deferred return: ${this.toDisplayDollar(yearly.pretaxReturn, yearly)}`,
        `Roth return: ${this.toDisplayDollar(yearly.rothReturn, yearly)}`,
        `Brokerage return: ${this.toDisplayDollar(yearly.investmentReturn, yearly)}`,
        `Total inflow: ${this.toDisplayDollar(this.getTotalIncome(yearly), yearly)}`,
        `Inflow as a percentage of year-end net worth: ${this.getNetWorthPercentage(this.getTotalIncome(yearly), yearly)}`,
      ].join("\n");
    },
    getExpensesTooltip(yearly) {
      return [
        `Regular spending: ${this.toDisplayDollar(yearly.spending - yearly.additionalExpense, yearly)}`,
        `One-time expenses: ${this.toDisplayDollar(yearly.additionalExpense, yearly)}`,
        `Federal income tax: ${this.toDisplayDollar(yearly.ordinaryIncomeTax, yearly)}`,
        `FICA: ${this.toDisplayDollar(yearly.fica, yearly)}`,
        `Capital gains tax: ${this.toDisplayDollar(yearly.capitalGainTax, yearly)}`,
        `NIIT: ${this.toDisplayDollar(yearly.niit, yearly)}`,
        `State tax: ${this.toDisplayDollar(yearly.stateTax, yearly)}`,
        `Medicare Part B: ${this.toDisplayDollar(yearly.medicare, yearly)}`,
        `Total outflow: ${this.toDisplayDollar(this.getTotalExpenses(yearly), yearly)}`,
        `Outflow as a percentage of year-end net worth: ${this.getNetWorthPercentage(this.getTotalExpenses(yearly), yearly)}`,
      ].join("\n");
    },
    getInvestmentTooltip(yearly) {
      const previousYear = yearly.year - 1;
      const enteringBalance =
        yearly.investmentPriorYearBalance === null
          ? [
              `Initial balance entering year: ${this.toDisplayDollar(yearly.investmentStartingBalance, yearly)}`,
            ]
          : [
              `Previous row balance: ${this.toDisplayDollar(yearly.investmentPriorYearBalance, yearly, previousYear)}`,
              `Previous cash savings: ${this.toDisplayDollar(yearly.investmentPriorYearCashFlow, yearly, previousYear)}`,
              `Previous investment withdrawal: -${this.toDisplayDollar(yearly.investmentPriorYearWithdrawal, yearly, previousYear)}`,
              `Balance entering year: ${this.toDisplayDollar(yearly.investmentStartingBalance, yearly)}`,
            ];
      return [
        ...enteringBalance,
        `Annual return: ${this.toDisplayDollar(yearly.investmentReturn, yearly)}`,
        `One-time incomes: ${this.toDisplayDollar(yearly.investmentContribution, yearly)}`,
        `One-time expenses: -${this.toDisplayDollar(yearly.additionalExpenseFromInvestment, yearly)}`,
        `Balance shown: ${this.toDisplayDollar(yearly.investment, yearly)}`,
      ].join("\n");
    },
    getPretaxTooltip(yearly) {
      const previousYear = yearly.year - 1;
      const enteringBalance =
        yearly.pretaxPriorYearBalance === null
          ? [
              `Initial balance entering year: ${this.toDisplayDollar(yearly.pretaxStartingBalance, yearly)}`,
            ]
          : [
              `Previous row balance: ${this.toDisplayDollar(yearly.pretaxPriorYearBalance, yearly, previousYear)}`,
              `401(k) contribution and match added: ${this.toDisplayDollar(yearly.pretaxPriorYearContribution, yearly, previousYear)}`,
              `Distribution or conversion: -${this.toDisplayDollar(yearly.pretaxPriorYearDistribution, yearly, previousYear)}`,
              `Previous spending withdrawal: -${this.toDisplayDollar(yearly.pretaxPriorYearWithdrawal, yearly, previousYear)}`,
              `Balance entering year: ${this.toDisplayDollar(yearly.pretaxStartingBalance, yearly)}`,
            ];
      return [
        ...enteringBalance,
        `Annual return: ${this.toDisplayDollar(yearly.pretaxReturn, yearly)}`,
        `Balance shown: ${this.toDisplayDollar(yearly.pretaxBalance, yearly)}`,
      ].join("\n");
    },
    getRothTooltip(yearly) {
      const previousYear = yearly.year - 1;
      const enteringBalance =
        yearly.rothPriorYearBalance === null
          ? [
              `Initial balance entering year: ${this.toDisplayDollar(yearly.rothStartingBalance, yearly)}`,
            ]
          : [
              `Previous row balance: ${this.toDisplayDollar(yearly.rothPriorYearBalance, yearly, previousYear)}`,
              `Pretax distribution added: ${this.toDisplayDollar(yearly.rothPriorYearDistribution, yearly, previousYear)}`,
              `Roth 401(k) contribution and match: ${this.toDisplayDollar(yearly.rothPriorYearContribution, yearly, previousYear)}`,
              `Roth withdrawal: -${this.toDisplayDollar(yearly.rothPriorYearWithdrawal, yearly, previousYear)}`,
              `Balance entering year: ${this.toDisplayDollar(yearly.rothStartingBalance, yearly)}`,
            ];
      return [
        ...enteringBalance,
        `Annual return: ${this.toDisplayDollar(yearly.rothReturn, yearly)}`,
        `Balance shown: ${this.toDisplayDollar(yearly.roth, yearly)}`,
      ].join("\n");
    },
    getNetWorthTooltip(yearly) {
      return [
        `Year-end tax-deferred balance: ${this.toDisplayDollar(yearly.yearEndPretaxBalance, yearly)}`,
        `Year-end Roth balance: ${this.toDisplayDollar(yearly.yearEndRothBalance, yearly)}`,
        `Year-end investment balance: ${this.toDisplayDollar(yearly.yearEndInvestmentBalance, yearly)}`,
        `Year-end net worth: ${this.toDisplayDollar(yearly.yearEndNetWorth, yearly)}`,
      ].join("\n");
    },
  },
  template: /* html */ `

    <section class="section-card">
      <h6 class="section-card-heading">Yearly Projection</h6>
      <div class="d-flex justify-content-end align-items-center mb-2">
        <div class="form-check form-switch mb-0">
          <input class="form-check-input" id="today-dollars" type="checkbox" role="switch" v-model="state.showTodaysDollars" />
          <label class="form-check-label" for="today-dollars">Display amounts in today's dollars</label>
        </div>
      </div>
      <div class="row" @change="actions.saveState" style="margin-left: 0.5em">
      <div class="form-check col">
        <input class="form-check-input" id="col-age" type="checkbox" v-model="state.data.columns.age" />
        <label class="form-check-label" for="col-age">Age</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-year" type="checkbox" v-model="state.data.columns.year" />
        <label class="form-check-label" for="col-year">Year</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-salary" type="checkbox" v-model="state.data.columns.salary" />
        <label class="form-check-label" for="col-salary">Salary</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-contrib" type="checkbox" v-model="state.data.columns.contrib" />
        <label class="form-check-label" for="col-contrib">401K Contrib</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-contribRoth" type="checkbox" v-model="state.data.columns.contribRoth" />
        <label class="form-check-label" for="col-contribRoth">Roth 401K Contrib</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-rmd" type="checkbox" v-model="state.data.columns.rmd" />
        <label class="form-check-label" for="col-rmd" title="Required Minimum Distribution">RMD</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-pretax" type="checkbox" v-model="state.data.columns.pretax" />
        <label title="traditional 401k, IRA, etc" class="form-check-label" for="col-pretax">Tax Deferred Balance</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-roth" type="checkbox" v-model="state.data.columns.roth" />
        <label class="form-check-label" for="col-roth">Roth Balance</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-investment" type="checkbox" v-model="state.data.columns.investment" />
        <label class="form-check-label" for="col-investment">Taxable brokerage</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-ss" type="checkbox" v-model="state.data.columns.ss" />
        <label class="form-check-label" for="col-ss">Social Security</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-dist" type="checkbox" v-model="state.data.columns.conversionAmount" />
        <label class="form-check-label" for="col-dist">Roth Conversion</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-medicare" type="checkbox" v-model="state.data.columns.medicare" />
        <label class="form-check-label" for="col-medicare">MedicareB Prem</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-spending" type="checkbox" v-model="state.data.columns.spending" />
        <label class="form-check-label" for="col-spending">Spending</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-tax" type="checkbox" v-model="state.data.columns.tax" />
        <label class="form-check-label" for="col-tax">Taxes</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-inflow" type="checkbox" v-model="state.data.columns.inflow" />
        <label class="form-check-label" for="col-inflow">Inflow</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-outflow" type="checkbox" v-model="state.data.columns.outflow" />
        <label class="form-check-label" for="col-outflow">Outflow</label>
      </div>
      <div class="form-check col">
        <input class="form-check-input" id="col-net" type="checkbox" v-model="state.data.columns.netWorth" />
        <label class="form-check-label" for="col-net">Year-End Net Worth</label>
      </div>
      </div>
    <table class="table table-strip table-hover mt-1">
      <thead>
        <th v-if="state.data.columns.age">Age</th>
        <th v-if="state.data.columns.year">Year</th>
        <th v-if="state.data.columns.salary">Salary</th>
        <th title="Includes traditional employee contributions and their share of employer match" v-if="state.data.columns.contrib">401k Contrib</th>
        <th title="Includes Roth employee contributions and their share of employer match" v-if="state.data.columns.contribRoth">Roth 401k Contrib</th>
        <th title="Required Minimum Distribution" v-if="state.data.columns.rmd">RMD</th>
        <th v-if="state.data.columns.pretax" title="traditional 401k, IRA">Tax Deferred Balance</th>
        <th v-if="state.data.columns.roth">Roth Balance</th>
        <th v-if="state.data.columns.investment" title="taxable brokerage + savings">Brokerage</th>
        <th v-if="state.data.columns.ss">Social Security</th>
        <th v-if="state.data.columns.conversionAmount">Roth Conversion</th>
        <th v-if="state.data.columns.medicare">Medicare B</th>
        <th v-if="state.data.columns.spending" title="inflation adjusted">Spending</th>
        <th title="FICA, Federal, State, Ordinary Income and Capital Gains" v-if="state.data.columns.tax">Taxes</th>
        <th v-if="state.data.columns.inflow">Total Inflow</th>
        <th v-if="state.data.columns.outflow">Total Outflow</th>
        <th v-if="state.data.columns.netWorth">Year-End Net Worth</th>
      </thead>
      <tbody>
        <tr v-for="yearly in state.data.yearlyData" :class="{ retirementAge: yearly.age === state.data.person.retirement.age, rmdAge: yearly.age === state.data.rmd.age, medicareAge: yearly.age === state.data.medicare.age, ssAge: yearly.age === state.data.person.ss.age, noPenaltyAge: yearly.age === state.data.noPenaltyWithdraw.age }" :title="yearly.title">
          <td v-if="state.data.columns.age">{{yearly.age}}</td>
          <td v-if="state.data.columns.year">{{yearly.year}}</td>
          <td v-if="state.data.columns.salary">{{toDisplayDollar(yearly.salary, yearly)}}</td>
          <td v-if="state.data.columns.contrib">{{toDisplayDollar(yearly.k401, yearly)}}</td>
          <td v-if="state.data.columns.contribRoth">{{toDisplayDollar(yearly.roth401k, yearly)}}</td>
          <td v-if="state.data.columns.rmd">{{toDisplayDollar(yearly.rmd, yearly)}}</td>
          <td v-if="state.data.columns.pretax"><span :class="{negative: yearly.pretaxBalance < 0, positive: yearly.pretaxBalance > 0}" :title="getPretaxTooltip(yearly)">{{toDisplayDollar(yearly.pretaxBalance, yearly)}}</span></td>
          <td v-if="state.data.columns.roth"><span :class="{negative: yearly.roth < 0, positive: yearly.roth > 0}" :title="getRothTooltip(yearly)">{{toDisplayDollar(yearly.roth, yearly)}}</span></td>
          <td v-if="state.data.columns.investment"><span :class="{negative: yearly.investment < 0, positive: yearly.investment > 0}" :title="getInvestmentTooltip(yearly)">{{toDisplayDollar(yearly.investment, yearly)}}</span></td>
          <td v-if="state.data.columns.ss"><span :class="{positive: yearly.ss > 0}">{{toDisplayDollar(yearly.ss, yearly)}}</span></td>
          <td v-if="state.data.columns.conversionAmount" class="roth-conversion">{{toDisplayDollar(yearly.conversionAmount, yearly)}}</td>
          <td v-if="state.data.columns.medicare"><span :class="{negative: yearly.medicare > 0}">-{{toDisplayDollar(yearly.medicare, yearly)}}</span></td>
          <td v-if="state.data.columns.spending" class="spending" :title="yearly.additionalExpense ? 'Includes one-time expenses of ' + toDisplayDollar(yearly.additionalExpense, yearly) : ''">-{{toDisplayDollar(yearly.spending, yearly)}}</td>
          <td v-if="state.data.columns.tax"><span :class="{negative: yearly.tax > 0}" :title="getTaxTooltip(yearly)">-{{toDisplayDollar(yearly.tax, yearly)}}</span></td>
          <td v-if="state.data.columns.inflow"><span class="positive" :title="getIncomeTooltip(yearly)">{{toDisplayDollar(getTotalIncome(yearly), yearly)}}</span></td>
          <td v-if="state.data.columns.outflow"><span class="negative" :title="getExpensesTooltip(yearly)">-{{toDisplayDollar(getTotalExpenses(yearly), yearly)}}</span></td>
          <td v-if="state.data.columns.netWorth"><span :class="{negative: yearly.yearEndNetWorth < 0, positive: yearly.yearEndNetWorth > 0}" :title="getNetWorthTooltip(yearly)">{{toDisplayDollar(yearly.yearEndNetWorth, yearly)}}</span></td>
        </tr>
      </tbody>
    </table>
    </section>
  `,
});
